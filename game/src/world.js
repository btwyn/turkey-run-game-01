// The game's rules and state, with no drawing and no browser in it: the turkey's
// jump and slide, the farmer closing in from behind, the farmyard obstacles
// (fences to jump, ovens to jump, flying carving knives to slide under), corn to
// collect, distance, score, lives and the escape at 1000 metres. step() advances
// one fixed step and returns what happened as bit flags, so the caller can react
// (sounds, announcements) without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns.

import {
  ESCAPE_DISTANCE,
  FARMER,
  FIELD,
  LIVES,
  OBSTACLE,
  POOL,
  PX_PER_METRE,
  SCORE,
  SPAWN,
  SPEED,
  TURKEY,
  TURKEY_X,
} from './config.js';
import { pick } from './random.js';

export const KIND_FENCE = 'fence';
export const KIND_OVEN = 'oven';
export const KIND_KNIFE = 'knife';

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_DODGE = 16;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const player = {
    y: 0, // feet height above the ground
    vy: 0,
    onGround: true,
    sliding: false,
    slideTimer: 0,
    invulnerable: 0,
    squash: 0,
    flap: 0,
  };
  const obstacles = [];
  for (let i = 0; i < POOL.obstacles; i += 1) {
    obstacles.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, passed: false, wobble: 0 });
  }
  const corn = [];
  for (let i = 0; i < POOL.corn; i += 1) {
    corn.push({ active: false, x: 0, y: 0, bob: 0 });
  }
  const particles = [];
  for (let i = 0; i < POOL.particles; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 4, color: '#fff', spin: 0 });
  }
  const popups = [];
  for (let i = 0; i < POOL.popups; i += 1) {
    popups.push({ active: false, x: 0, y: 0, text: '', life: 0, color: '#fff' });
  }

  const state = {
    player,
    obstacles,
    corn,
    particles,
    popups,
    score: 0,
    distance: 0,
    lives: LIVES,
    speed: SPEED.start,
    gap: FARMER.startGap,
    elapsed: 0,
    shake: 0,
    scroll: 0,
    obstacleTimer: SPAWN.firstGap,
    cornTimer: SPAWN.cornGap,
    over: false,
    escaped: false,
    reason: '',
    dustTimer: 0,
    lastHitKind: '',
    lastHitDistance: 0,
  };

  function reset() {
    player.y = 0;
    player.vy = 0;
    player.onGround = true;
    player.sliding = false;
    player.slideTimer = 0;
    player.invulnerable = 0;
    player.squash = 0;
    player.flap = 0;
    for (const item of obstacles) item.active = false;
    for (const cob of corn) cob.active = false;
    for (const particle of particles) particle.active = false;
    for (const popup of popups) popup.active = false;
    state.score = 0;
    state.distance = 0;
    state.lives = LIVES;
    state.speed = SPEED.start;
    state.gap = FARMER.startGap;
    state.elapsed = 0;
    state.shake = 0;
    state.scroll = 0;
    state.obstacleTimer = SPAWN.firstGap;
    state.cornTimer = SPAWN.cornGap;
    state.over = false;
    state.escaped = false;
    state.reason = '';
    state.dustTimer = 0;
  }

  function freeObstacle() {
    for (let i = 0; i < obstacles.length; i += 1) if (!obstacles[i].active) return obstacles[i];
    return null;
  }

  function freeCorn() {
    for (let i = 0; i < corn.length; i += 1) if (!corn[i].active) return corn[i];
    return null;
  }

  function freeParticle() {
    for (let i = 0; i < particles.length; i += 1) if (!particles[i].active) return particles[i];
    return null;
  }

  function burst(x, y, count, color, speed, size) {
    for (let i = 0; i < count; i += 1) {
      const p = freeParticle();
      if (!p) return;
      p.active = true;
      p.x = x;
      p.y = y;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      p.vx = Math.cos(angle) * v - state.speed * 0.25;
      p.vy = Math.sin(angle) * v - 60;
      p.maxLife = 0.5 + random() * 0.6;
      p.life = p.maxLife;
      p.size = size * (0.6 + random() * 0.8);
      p.color = color;
      p.spin = (random() - 0.5) * 12;
    }
  }

  function popup(x, y, text, color) {
    for (let i = 0; i < popups.length; i += 1) {
      if (popups[i].active) continue;
      popups[i].active = true;
      popups[i].x = x;
      popups[i].y = y;
      popups[i].text = text;
      popups[i].life = 0.9;
      popups[i].color = color;
      return;
    }
  }

  function spawnObstacle() {
    const item = freeObstacle();
    if (!item) return;
    const d = state.distance;
    const kinds = [KIND_FENCE, KIND_FENCE];
    if (d > 60) kinds.push(KIND_OVEN);
    if (d > 120) kinds.push(KIND_KNIFE, KIND_KNIFE);
    if (d > 350) kinds.push(KIND_OVEN, KIND_KNIFE);
    item.kind = pick(random, kinds);
    const spec = OBSTACLE[item.kind];
    item.width = spec.width;
    item.height = spec.height;
    item.x = FIELD.width + 60;
    item.y = item.kind === KIND_KNIFE ? FIELD.groundY - spec.flyHeight : FIELD.groundY - spec.height;
    item.passed = false;
    item.wobble = random() * Math.PI * 2;
    item.active = true;
    // Fences and knives sometimes fly in a pair, staggered; ovens never do —
    // two ovens back to back cannot both be jumped.
    if ((item.kind === KIND_KNIFE || item.kind === KIND_FENCE) && random() < 0.3 && d > 200) {
      const second = freeObstacle();
      if (second) {
        second.kind = item.kind;
        second.width = spec.width;
        second.height = spec.height;
        second.x = item.x + state.speed * (0.95 + random() * 0.3);
        second.y = item.y;
        second.passed = false;
        second.wobble = random() * Math.PI * 2;
        second.active = true;
      }
    }
  }

  function spawnCornArc(overX) {
    // A little arc of corn, usually over the next fence — a reward for jumping well.
    const count = 3 + Math.floor(random() * 3);
    for (let i = 0; i < count; i += 1) {
      const cob = freeCorn();
      if (!cob) return;
      cob.active = true;
      cob.x = overX + i * 46;
      const arc = Math.sin((i / Math.max(1, count - 1)) * Math.PI);
      cob.y = FIELD.groundY - 70 - arc * 110;
      cob.bob = random() * Math.PI * 2;
    }
  }

  function spawnCornLine() {
    const count = 3 + Math.floor(random() * 3);
    for (let i = 0; i < count; i += 1) {
      const cob = freeCorn();
      if (!cob) return;
      cob.active = true;
      cob.x = FIELD.width + 60 + i * 48;
      cob.y = FIELD.groundY - 46 - random() * 30;
      cob.bob = random() * Math.PI * 2;
    }
  }

  function turkeyBox() {
    const height = player.sliding ? TURKEY.slideHeight : TURKEY.height;
    return {
      x: TURKEY_X,
      y: FIELD.groundY - player.y - height,
      width: TURKEY.width,
      height,
    };
  }

  /**
   * One fixed step. `input` is { jump, slide } — jump is an edge (pressed this
   * step), slide is held. With `harmless` set (the title screen's backdrop) the
   * turkey runs, things scroll, but nothing can hurt it and nothing scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;
    state.speed = Math.min(SPEED.max, SPEED.start + SPEED.rampPerMetre * state.distance);
    const metres = (state.speed * dt) / PX_PER_METRE;
    state.distance += metres;
    state.scroll += state.speed * dt;
    if (!harmless) state.score += metres * SCORE.perMetre;

    // --- Turkey vertical motion ---
    if (input.jump && player.onGround && !player.sliding) {
      player.vy = TURKEY.jumpVelocity;
      player.onGround = false;
      player.squash = -0.25;
      burst(TURKEY_X + 30, FIELD.groundY - 4, 6, '#c9a06a', 120, 5);
    }
    if (!player.onGround) {
      player.vy -= TURKEY.gravity * dt;
      player.y += player.vy * dt;
      player.flap += dt * 22;
      if (player.y <= 0) {
        player.y = 0;
        player.vy = 0;
        player.onGround = true;
        player.squash = 0.3;
        burst(TURKEY_X + 30, FIELD.groundY - 4, 5, '#c9a06a', 100, 5);
      }
    }
    // Sliding is checked after the landing above, so a turkey that touches
    // down this very step can duck under a knife in the same step. Holding
    // slide keeps the turkey down; a tap slides for slideSeconds. The timer
    // only counts down while slide is not held, so the slide can never end
    // for one frame in the middle of a knife pass.
    if (input.slide && player.onGround) {
      player.sliding = true;
      player.slideTimer = TURKEY.slideSeconds;
    } else if (player.sliding) {
      player.slideTimer -= dt;
      if (player.slideTimer <= 0) player.sliding = false;
    }
    if (player.squash !== 0) player.squash *= Math.pow(0.001, dt);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);

    // --- The farmer creeps closer unless corn slows him ---
    if (!harmless) {
      state.gap = Math.max(0, state.gap - FARMER.creepPerSecond * dt);
      if (state.gap <= 0) {
        state.over = true;
        state.escaped = false;
        state.reason = 'grabbed';
        return EVENT_OVER;
      }
    }

    // --- Spawning ---
    state.obstacleTimer -= dt;
    if (state.obstacleTimer <= 0) {
      spawnObstacle();
      const gap = Math.max(
        SPAWN.minGap,
        SPAWN.firstGap - SPAWN.gapShrinkPerMetre * state.distance,
      );
      state.obstacleTimer += gap * (0.9 + random() * 0.3);
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      if (random() < 0.55) spawnCornArc(FIELD.width + 120);
      else spawnCornLine();
      state.cornTimer += SPAWN.cornGap + random() * SPAWN.cornJitter;
    }

    // --- Running dust ---
    state.dustTimer -= dt;
    if (state.dustTimer <= 0 && player.onGround) {
      const p = freeParticle();
      if (p) {
        p.active = true;
        p.x = TURKEY_X + 6;
        p.y = FIELD.groundY - 4;
        p.vx = -state.speed * 0.3 - random() * 40;
        p.vy = -30 - random() * 50;
        p.maxLife = 0.5;
        p.life = 0.5;
        p.size = 4 + random() * 4;
        p.color = '#c9a06a';
        p.spin = 0;
      }
      state.dustTimer = 0.09;
    }

    const box = turkeyBox();

    // --- Obstacles move left, collide, and get dodged ---
    for (let i = 0; i < obstacles.length; i += 1) {
      const item = obstacles[i];
      if (!item.active) continue;
      item.x -= state.speed * dt;
      if (item.kind === KIND_KNIFE) item.wobble += dt * 9;
      if (item.x + item.width < -80) {
        item.active = false;
        continue;
      }
      if (!item.passed && item.x + item.width < TURKEY_X) {
        item.passed = true;
        if (!harmless) {
          state.score += SCORE.dodge;
          popup(TURKEY_X + 80, FIELD.groundY - 190, `+${SCORE.dodge}`, '#fff3dc');
          events |= EVENT_DODGE;
        }
      }
      if (harmless || player.invulnerable > 0) continue;
      const hitBox = {
        x: item.x + (item.kind === KIND_OVEN ? 6 : 4),
        y: item.y + (item.kind === KIND_KNIFE ? 4 : 2),
        width: item.width - (item.kind === KIND_OVEN ? 12 : 8),
        height: item.height - (item.kind === KIND_KNIFE ? 8 : 2),
      };
      if (!overlaps(box, hitBox)) continue;
      item.active = false;
      state.lives -= 1;
      state.lastHitKind = item.kind;
      state.lastHitDistance = state.distance;
      state.gap = Math.max(0, state.gap - FARMER.lungeOnHit);
      state.shake = 1;
      player.invulnerable = TURKEY.invulnerable;
      burst(TURKEY_X + 33, box.y + 40, 14, '#e8a33c', 260, 7);
      burst(TURKEY_X + 33, box.y + 40, 8, '#fff3dc', 200, 5);
      popup(TURKEY_X + 20, box.y - 20, 'OUCH!', '#ff5a3c');
      events |= EVENT_HIT;
      if (state.lives <= 0 || state.gap <= 0) {
        state.over = true;
        state.escaped = false;
        state.reason = state.lives <= 0 ? 'dinner' : 'grabbed';
        return events | EVENT_OVER;
      }
    }

    // --- Corn moves left and gets collected ---
    for (let i = 0; i < corn.length; i += 1) {
      const cob = corn[i];
      if (!cob.active) continue;
      cob.x -= state.speed * dt;
      cob.bob += dt * 6;
      if (cob.x < -60) {
        cob.active = false;
        continue;
      }
      if (harmless) continue;
      const cobBox = { x: cob.x - 14, y: cob.y - 14, width: 28, height: 28 };
      if (!overlaps(box, cobBox)) continue;
      cob.active = false;
      state.score += SCORE.corn;
      state.gap = Math.min(FARMER.maxGap, state.gap + FARMER.gapPerCorn);
      popup(cob.x, cob.y - 24, `+${SCORE.corn} corn!`, '#f2c94c');
      burst(cob.x, cob.y, 6, '#f2c94c', 140, 5);
      events |= EVENT_CORN;
    }

    // --- Particles and popups age ---
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      p.vx *= 1 - 1.6 * dt;
    }
    for (let i = 0; i < popups.length; i += 1) {
      const p = popups[i];
      if (!p.active) continue;
      p.life -= dt;
      p.y -= 42 * dt;
      if (p.life <= 0) p.active = false;
    }

    // --- Escape! ---
    if (!harmless && state.distance >= ESCAPE_DISTANCE) {
      state.over = true;
      state.escaped = true;
      state.reason = 'escaped';
      state.score += SCORE.escapeBonus;
      return events | EVENT_ESCAPED | EVENT_OVER;
    }
    return events;
  }

  /** Force the run into its escaped end (used only by the screenshot staging). */
  function forceEscape() {
    state.distance = ESCAPE_DISTANCE;
    state.over = true;
    state.escaped = true;
    state.reason = 'escaped';
    if (state.lives <= 0) state.lives = 1;
    if (state.score < 1200) state.score = 1200 + Math.floor(random() * 300);
  }

  /** Force the run into its caught end (used only by the screenshot staging). */
  function forceCaught() {
    state.lives = 0;
    state.gap = 0;
    state.over = true;
    state.escaped = false;
    state.reason = 'grabbed';
  }

  reset();
  return { state, reset, step, forceEscape, forceCaught, burst, popup };
}
