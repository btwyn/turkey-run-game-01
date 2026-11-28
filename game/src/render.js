// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Everything is canvas vector art — a dusk farmyard in
// parallax (sun, clouds, barn, autumn trees, fences, hay), a squash-and-stretch
// turkey with flapping wings and a panicked eye, the farmer chasing from the
// left, ovens glowing hot, carving knives spinning through the air — plus the
// HUD and the title / pause / end panels. Text that holds a number is rebuilt
// only when the number changes, so a frame allocates nothing.

import { ESCAPE_DISTANCE, FARMER, FIELD, FONT, LIVES, PALETTE, TURKEY_X } from './config.js';
import { KIND_FENCE, KIND_KNIFE, KIND_OVEN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines. */
const PANEL = { width: 640, top: 118, line: 32, bottom: 76 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const distanceLabel = cachedLabel('');
  const finalLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function ellipse(x, y, rx, ry) {
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.lineTo(x + w - r, y);
    context.arcTo(x + w, y, x + w, y + r, r);
    context.lineTo(x + w, y + h - r);
    context.arcTo(x + w, y + h, x + w - r, y + h, r);
    context.lineTo(x + r, y + h);
    context.arcTo(x, y + h, x, y + h - r, r);
    context.lineTo(x, y + r);
    context.arcTo(x, y, x + r, y, r);
    context.closePath();
    context.fill();
  }

  // ---------- background ----------

  function drawSky(state) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(0.55, PALETTE.skyMid);
    gradient.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Low autumn sun with a warm glow.
    const glow = context.createRadialGradient(1010, 150, 10, 1010, 150, 190);
    glow.addColorStop(0, PALETTE.sunGlow);
    glow.addColorStop(1, 'rgba(255,158,79,0)');
    context.fillStyle = glow;
    context.fillRect(820, -40, 380, 380);
    context.fillStyle = PALETTE.sun;
    ellipse(1010, 150, 52, 52);
    // Drifting clouds, slow parallax.
    context.fillStyle = 'rgba(255,227,194,0.75)';
    const clouds = [
      [(state.scroll * 0.08) % 1500 - 110, 92, 1],
      [(state.scroll * 0.08 + 700) % 1500 - 110, 160, 0.7],
      [(state.scroll * 0.08 + 1150) % 1500 - 110, 60, 0.85],
    ];
    for (const [cx, cy, s] of clouds) {
      ellipse(cx, cy, 64 * s, 16 * s);
      ellipse(cx + 44 * s, cy + 6 * s, 46 * s, 13 * s);
      ellipse(cx - 48 * s, cy + 7 * s, 40 * s, 12 * s);
    }
    // Three distant birds, flapping slowly.
    context.strokeStyle = 'rgba(43,26,18,0.8)';
    context.lineWidth = 3;
    const flap = Math.sin(state.elapsed * 6) * 6;
    for (let i = 0; i < 3; i += 1) {
      const bx = 300 + i * 90 - ((state.scroll * 0.15 + i * 160) % 1400);
      const by = 110 + i * 26;
      context.beginPath();
      context.moveTo(bx - 12, by + flap);
      context.quadraticCurveTo(bx, by - 6, bx, by);
      context.quadraticCurveTo(bx, by - 6, bx + 12, by + flap);
      context.stroke();
    }
  }

  function drawHills(state) {
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      const y = FIELD.groundY - 120 - Math.sin((x + state.scroll * 0.12) * 0.004) * 46;
      context.lineTo(x, y);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
    // The barn, sitting on the far hill.
    const barnX = 880 - ((state.scroll * 0.2) % 1600);
    const barnY = FIELD.groundY - 168;
    context.fillStyle = PALETTE.barn;
    context.fillRect(barnX, barnY, 170, 120);
    context.fillStyle = PALETTE.barnRoof;
    context.beginPath();
    context.moveTo(barnX - 12, barnY);
    context.lineTo(barnX + 85, barnY - 62);
    context.lineTo(barnX + 182, barnY);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.barnTrim;
    context.fillRect(barnX + 66, barnY + 52, 38, 68);
    context.fillRect(barnX + 14, barnY + 18, 30, 26);
    context.fillRect(barnX + 126, barnY + 18, 30, 26);
    context.strokeStyle = PALETTE.barnTrim;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(barnX + 66, barnY + 52);
    context.lineTo(barnX + 104, barnY + 120);
    context.moveTo(barnX + 104, barnY + 52);
    context.lineTo(barnX + 66, barnY + 120);
    context.stroke();
    // Autumn trees on the near hill.
    context.fillStyle = PALETTE.tree;
    for (let i = 0; i < 5; i += 1) {
      const tx = ((i * 317 + 140 - state.scroll * 0.35) % 1500 + 1500) % 1500 - 110;
      const ty = FIELD.groundY - 58;
      context.fillRect(tx - 4, ty - 62, 9, 62);
      context.fillStyle = i % 2 ? PALETTE.leaf : PALETTE.leaf2;
      ellipse(tx, ty - 84, 46, 38);
      ellipse(tx - 30, ty - 62, 28, 22);
      ellipse(tx + 32, ty - 60, 26, 20);
      context.fillStyle = PALETTE.tree;
    }
  }

  function drawGround(state) {
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundDark;
    context.fillRect(0, FIELD.groundY, FIELD.width, 8);
    // Dirt clods and grass tufts scrolling past.
    context.fillStyle = PALETTE.groundDark;
    for (let i = 0; i < 26; i += 1) {
      const gx = ((i * 173 + 40 - state.scroll) % 1400 + 1400) % 1400 - 60;
      const gy = FIELD.groundY + 22 + ((i * 47) % 76);
      ellipse(gx, gy, 12 + (i % 3) * 4, 4);
    }
    context.strokeStyle = PALETTE.grass;
    context.lineWidth = 3;
    for (let i = 0; i < 18; i += 1) {
      const gx = ((i * 211 + 90 - state.scroll * 1.0) % 1400 + 1400) % 1400 - 60;
      const gy = FIELD.groundY + 6;
      context.beginPath();
      context.moveTo(gx, gy);
      context.lineTo(gx - 5, gy - 12);
      context.moveTo(gx + 3, gy);
      context.lineTo(gx + 4, gy - 14);
      context.moveTo(gx + 8, gy);
      context.lineTo(gx + 12, gy - 10);
      context.stroke();
    }
    // Fence posts and rails along the back of the path.
    context.fillStyle = PALETTE.fence;
    for (let i = 0; i < 12; i += 1) {
      const fx = ((i * 128 - state.scroll * 0.85) % 1400 + 1400) % 1400 - 70;
      context.fillRect(fx, FIELD.groundY - 44, 10, 44);
    }
    context.fillRect(0, FIELD.groundY - 40, FIELD.width, 6);
    context.fillRect(0, FIELD.groundY - 22, FIELD.width, 6);
    // Hay bales rolling by.
    context.fillStyle = PALETTE.hay;
    for (let i = 0; i < 3; i += 1) {
      const hx = ((i * 521 + 260 - state.scroll * 0.6) % 1500 + 1500) % 1500 - 100;
      ellipse(hx, FIELD.groundY - 26, 44, 26);
      context.strokeStyle = '#b98a2e';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(hx, FIELD.groundY - 26, 30, 17, 0, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = PALETTE.hay;
    }
  }

  // ---------- actors ----------

  /** The turkey: a fan of tail feathers, a round brown body, a flapping wing, a
   *  panicked wide eye, a red wattle, and legs pumping as it runs. Squash and
   *  stretch sell the jump and the landing. */
  function drawTurkey(state) {
    const player = state.player;
    const feetY = FIELD.groundY - player.y;
    const sliding = player.sliding;
    const height = sliding ? 52 : 96;
    const blink = player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0;
    if (blink) return;
    const cx = TURKEY_X + 33;
    const runPhase = state.scroll * 0.055;
    const stretch = 1 + player.squash;
    const squashX = 1 - player.squash * 0.6;
    context.save();
    context.translate(cx, feetY);
    context.scale(squashX, stretch);
    // Tail fan, fanned behind.
    for (let i = 0; i < 4; i += 1) {
      const angle = -Math.PI / 2 + (i - 1.5) * 0.42;
      context.save();
      context.translate(-14, -height + 34);
      context.rotate(angle + Math.PI / 2);
      context.fillStyle = PALETTE.tail[i];
      ellipse(0, -34, 13, 34);
      context.fillStyle = 'rgba(255,243,220,0.85)';
      ellipse(0, -56, 4, 8);
      context.restore();
    }
    // Body.
    context.fillStyle = PALETTE.turkey;
    ellipse(0, -height + 44, 34, 40);
    context.fillStyle = PALETTE.turkeyDark;
    ellipse(-6, -height + 52, 22, 28);
    // Wing, flapping hard when airborne, tucked when sliding.
    const flap = player.onGround ? Math.sin(runPhase * 2) * 6 : Math.sin(player.flap) * 16;
    context.save();
    context.translate(-4, -height + 46);
    context.rotate(sliding ? -0.5 : -0.25 - flap * 0.02);
    context.fillStyle = '#a86a3a';
    ellipse(-12, 0, 22, 13);
    context.fillStyle = '#c98a4a';
    ellipse(-16, -2, 16, 9);
    context.restore();
    // Legs pumping (hidden while sliding).
    if (!sliding) {
      context.strokeStyle = '#f2a93c';
      context.lineWidth = 5;
      const legA = Math.sin(runPhase) * 12;
      const legB = Math.sin(runPhase + Math.PI) * 12;
      context.beginPath();
      context.moveTo(-8, -8);
      context.lineTo(-8 + legA, 0);
      context.moveTo(8, -8);
      context.lineTo(8 + legB, 0);
      context.stroke();
    }
    // Neck and head.
    context.fillStyle = PALETTE.turkey;
    context.fillRect(12, -height - 6, 12, 22);
    context.fillStyle = PALETTE.head;
    ellipse(20, -height - 12, 13, 12);
    // Panicked wide eye.
    context.fillStyle = '#ffffff';
    ellipse(24, -height - 16, 5, 6);
    context.fillStyle = '#1b1b1b';
    ellipse(26, -height - 16, 2.6, 3.4);
    // Beak and wattle.
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(30, -height - 12);
    context.lineTo(44, -height - 8);
    context.lineTo(30, -height - 5);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    ellipse(26, -height + 2, 4, 8);
    // Sweat drop of panic.
    context.fillStyle = 'rgba(180,220,255,0.9)';
    ellipse(10, -height - 28, 3, 5);
    context.restore();
  }

  /** The farmer: red-faced, straw hat, overalls, sprinting after the turkey with
   *  arms reaching. He sits gap px behind the turkey; when he is on screen the
   *  player knows exactly how close dinner is. */
  function drawFarmer(state) {
    const gap = state.gap;
    const frontX = TURKEY_X - gap;
    if (frontX + FARMER.width < -20) return;
    const feetY = FIELD.groundY + 4;
    const bob = Math.abs(Math.sin(state.elapsed * 11)) * 8;
    const cx = frontX + FARMER.width / 2;
    context.save();
    context.translate(cx, feetY - bob);
    // Legs.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 12;
    const legA = Math.sin(state.elapsed * 11) * 18;
    context.beginPath();
    context.moveTo(-14, -58);
    context.lineTo(-14 + legA, 0);
    context.moveTo(14, -58);
    context.lineTo(14 - legA, 0);
    context.stroke();
    // Overalls body.
    context.fillStyle = PALETTE.farmerOveralls;
    roundRect(-30, -118, 60, 66, 10);
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(-30, -118, 60, 26);
    // Reaching arms.
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 11;
    const reach = Math.sin(state.elapsed * 11) * 6;
    context.beginPath();
    context.moveTo(20, -106);
    context.lineTo(52, -96 + reach);
    context.moveTo(16, -96);
    context.lineTo(48, -78 - reach);
    context.stroke();
    context.fillStyle = PALETTE.farmerSkin;
    ellipse(54, -96 + reach, 8, 8);
    ellipse(50, -78 - reach, 8, 8);
    // Head, red with effort.
    context.fillStyle = '#d96a4a';
    ellipse(0, -138, 20, 20);
    context.fillStyle = PALETTE.farmerSkin;
    ellipse(2, -136, 17, 17);
    // Angry eyes and shouting mouth.
    context.fillStyle = '#1b1b1b';
    ellipse(-4, -140, 2.4, 3);
    ellipse(8, -140, 2.4, 3);
    context.strokeStyle = '#1b1b1b';
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(-8, -148);
    context.lineTo(0, -145);
    context.moveTo(12, -148);
    context.lineTo(4, -145);
    context.stroke();
    context.fillStyle = '#5a1a12';
    ellipse(2, -126, 6, 4);
    // Straw hat.
    context.fillStyle = PALETTE.farmerHat;
    ellipse(0, -154, 30, 8);
    ellipse(0, -160, 18, 10);
    context.fillStyle = '#8a6a2a';
    context.fillRect(-18, -160, 36, 5);
    context.restore();
    // Shout bubble when he is closing in.
    if (gap < 170) {
      context.fillStyle = '#fff3dc';
      roundRect(frontX - 10, feetY - 240, 150, 44, 12);
      context.fillStyle = '#241610';
      text('COME BACK HERE!', frontX + 65, feetY - 210, 19, '#241610', 'center', true);
    }
  }

  function drawFence(item) {
    context.fillStyle = PALETTE.fence;
    context.fillRect(item.x, item.y, 8, item.height);
    context.fillRect(item.x + item.width - 8, item.y, 8, item.height);
    context.fillRect(item.x - 4, item.y + 10, item.width + 8, 8);
    context.fillRect(item.x - 4, item.y + 34, item.width + 8, 8);
    context.fillStyle = '#e8a33c';
    context.fillRect(item.x + item.width / 2 - 8, item.y - 22, 16, 16);
    context.fillStyle = '#c94a2e';
    text('!', item.x + item.width / 2, item.y - 9, 14, '#c94a2e', 'center', true);
  }

  function drawOven(item) {
    // A big farmhouse oven, door glowing orange-hot, chimney puffing — jump it.
    context.fillStyle = PALETTE.oven;
    roundRect(item.x, item.y, item.width, item.height, 8);
    context.fillStyle = PALETTE.ovenDoor;
    roundRect(item.x + 14, item.y + 44, item.width - 28, 58, 6);
    const flicker = 0.6 + Math.sin(item.wobble * 2) * 0.4;
    context.fillStyle = `rgba(255,122,42,${0.55 + flicker * 0.4})`;
    roundRect(item.x + 22, item.y + 54, item.width - 44, 38, 4);
    context.fillStyle = PALETTE.oven;
    context.fillRect(item.x + item.width - 26, item.y - 26, 20, 26);
    context.fillStyle = 'rgba(255,243,220,0.7)';
    ellipse(item.x + item.width - 16, item.y - 34, 8, 6);
    ellipse(item.x + item.width - 10, item.y - 46, 6, 5);
    context.fillStyle = '#dfe4ec';
    context.fillRect(item.x + 12, item.y + 12, 26, 8);
    context.fillRect(item.x + item.width - 38, item.y + 12, 26, 8);
    text('HOT!', item.x + item.width / 2, item.y + 30, 18, '#ffd76e', 'center', true);
  }

  function drawKnife(item, state) {
    // A carving knife spinning end over end through the air — slide under it.
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2 + Math.sin(item.wobble) * 6;
    context.save();
    context.translate(cx, cy);
    context.rotate(Math.sin(item.wobble * 0.5) * 0.35);
    context.fillStyle = PALETTE.knifeHandle;
    roundRect(-46, -6, 26, 12, 5);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(-20, -9);
    context.lineTo(40, -7);
    context.lineTo(48, 0);
    context.lineTo(40, 7);
    context.lineTo(-20, 9);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.knifeEdge;
    context.fillRect(-20, 6, 58, 2);
    context.restore();
    // Motion streak.
    context.strokeStyle = 'rgba(223,228,236,0.5)';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(item.x + item.width + 8, cy);
    context.lineTo(item.x + item.width + 52, cy);
    context.stroke();
    void state;
  }

  function drawCorn(state) {
    for (const cob of state.corn) {
      if (!cob.active) continue;
      const bobY = Math.sin(cob.bob) * 4;
      const x = cob.x;
      const y = cob.y + bobY;
      context.fillStyle = PALETTE.cornHusk;
      context.beginPath();
      context.moveTo(x - 12, y - 6);
      context.lineTo(x - 20, y + 14);
      context.lineTo(x - 6, y + 10);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(x + 12, y - 6);
      context.lineTo(x + 20, y + 14);
      context.lineTo(x + 6, y + 10);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.corn;
      ellipse(x, y, 12, 16);
      context.strokeStyle = '#d9a92e';
      context.lineWidth = 2;
      for (let r = -1; r <= 1; r += 1) {
        context.beginPath();
        context.moveTo(x + r * 5, y - 12);
        context.lineTo(x + r * 5, y + 12);
        context.stroke();
      }
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.save();
      context.translate(p.x, p.y);
      context.rotate(p.spin * (1 - p.life / p.maxLife));
      ellipse(0, 0, p.size, p.size * 0.6);
      context.restore();
    }
    context.globalAlpha = 1;
  }

  function drawPopups(state) {
    for (const p of state.popups) {
      if (!p.active) continue;
      context.globalAlpha = Math.min(1, p.life * 2);
      text(p.text, p.x, p.y, 22, p.color, 'center', true);
    }
    context.globalAlpha = 1;
  }

  function drawField(state) {
    drawSky(state);
    drawHills(state);
    drawGround(state);
    drawCorn(state);
    for (const item of state.obstacles) {
      if (!item.active) continue;
      if (item.kind === KIND_FENCE) drawFence(item);
      else if (item.kind === KIND_OVEN) drawOven(item);
      else if (item.kind === KIND_KNIFE) drawKnife(item, state);
    }
    drawFarmer(state);
    drawTurkey(state);
    drawParticles(state);
    drawPopups(state);
    // Distance markers: a little signpost every 250 m.
    const nextMark = Math.ceil(state.distance / 250) * 250;
    const markX = FIELD.width + 40 - ((nextMark - state.distance) * 46);
    if (nextMark <= ESCAPE_DISTANCE && markX > -40 && markX < FIELD.width + 40) {
      context.fillStyle = PALETTE.fence;
      context.fillRect(markX, FIELD.groundY - 92, 8, 92);
      context.fillStyle = '#f2e3c2';
      context.fillRect(markX, FIELD.groundY - 92, 84, 30);
      text(`${nextMark} m`, markX + 42, FIELD.groundY - 70, 17, '#241610', 'center', true);
    }
  }

  // ---------- HUD and panels ----------

  function drawHud(state, muted, screen) {
    context.textBaseline = 'top';
    // Score and distance, big and readable at a glance.
    context.fillStyle = 'rgba(36,22,16,0.55)';
    roundRect(16, 14, 250, 64, 12);
    text(scoreLabel(Math.floor(state.score)), 32, 22, 30, PALETTE.text, 'left', true);
    text(`${Math.floor(state.distance)} m / ${ESCAPE_DISTANCE} m`, 32, 56, 18, PALETTE.muted, 'left');
    // Progress bar to the forest.
    context.fillStyle = 'rgba(36,22,16,0.55)';
    roundRect(282, 14, 320, 64, 12);
    text('TO THE FOREST', 298, 22, 15, PALETTE.muted, 'left', true);
    context.fillStyle = '#4a2e1e';
    roundRect(298, 46, 288, 14, 7);
    context.fillStyle = PALETTE.good;
    const progress = Math.min(1, state.distance / ESCAPE_DISTANCE);
    if (progress > 0) roundRect(298, 46, 288 * progress, 14, 7);
    // A little pine tree marks the forest at the end of the bar.
    context.fillStyle = '#7fae4a';
    context.beginPath();
    context.moveTo(578, 40);
    context.lineTo(570, 56);
    context.lineTo(586, 56);
    context.closePath();
    context.fill();
    context.fillStyle = '#7a4a26';
    context.fillRect(576, 56, 4, 6);
    // Lives as little turkey feathers.
    context.fillStyle = 'rgba(36,22,16,0.55)';
    roundRect(FIELD.width - 246, 14, 230, 64, 12);
    text('LIVES', FIELD.width - 230, 22, 15, PALETTE.muted, 'left', true);
    for (let i = 0; i < LIVES; i += 1) {
      const lx = FIELD.width - 230 + i * 34;
      context.fillStyle = i < state.lives ? PALETTE.tail[i % 4] : 'rgba(255,243,220,0.25)';
      context.save();
      context.translate(lx + 12, 58);
      context.rotate(-0.4);
      ellipse(0, 0, 7, 13);
      context.restore();
    }
    // Farmer proximity warning — only while the run is live.
    if (screen === SCREEN_PLAY && state.gap < 150) {
      const pulse = 0.6 + Math.sin(state.elapsed * 10) * 0.4;
      context.globalAlpha = pulse;
      text("HE'S RIGHT BEHIND YOU!", FIELD.width / 2, 96, 26, PALETTE.danger, 'center', true);
      context.globalAlpha = 1;
    }
    // Mute hint.
    text(muted ? 'M: sound OFF' : 'M: mute', FIELD.width - 16, FIELD.height - 30, 15, PALETTE.muted, 'right');
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(20,10,6,0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 18);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(x + 18, y);
    context.lineTo(x + PANEL.width - 18, y);
    context.lineTo(x + PANEL.width - 18, y + height);
    context.lineTo(x + 18, y + height);
    context.closePath();
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 76, 46, accent || PALETTE.text, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 21, PALETTE.muted, 'center');
    }
    const blink = Math.sin(Date.now() / 300) > -0.4;
    if (blink) text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.corn, 'center', true);
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 18 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 12 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      drawPanel(
        'GOBBLE DASH',
        [
          "Thanksgiving is coming — and you're dinner.",
          'Outrun the farmer 1000 m to the forest!',
          'Jump fences & ovens · Slide under carving knives',
          'Grab corn to slow the farmer down · 3 lives',
          `Best score: ${best}`,
          '',
          'SPACE / ↑ / click — jump      ↓ / S — slide',
          'P — pause      M — mute',
        ],
        'Press Space or click to run for it!',
      );
      return;
    }
    drawHud(state, muted, screen);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The farmer waits for no turkey.', 'But right now, he waits for you.'], 'Press P to keep running');
    } else if (screen === SCREEN_OVER) {
      if (state.escaped) {
        drawPanel(
          'ESCAPED!',
          [
            'You made it to the forest — free at last!',
            `Distance: ${Math.floor(state.distance)} m   ·   ${finalLabel(Math.floor(state.score))}`,
            bestLabel(best),
            'The farmer is still out there. Run again?',
          ],
          'Press Space or click to run again',
          PALETTE.good,
        );
      } else {
        const reason =
          state.reason === 'grabbed'
            ? 'The farmer grabbed you by the tail feathers…'
            : 'Three stumbles — and dinner is served.';
        drawPanel(
          'CAUGHT!',
          [
            reason,
            `You ran ${Math.floor(state.distance)} m of ${ESCAPE_DISTANCE} m`,
            finalLabel(Math.floor(state.score)),
            bestLabel(best),
            'The oven was already warm. Try again?',
          ],
          'Press Space or click to try again',
          PALETTE.danger,
        );
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
