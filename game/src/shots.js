// The screenshot scenes behind ?shot=start|play|escaped|caught. Each one plays
// the real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (jump the fence or oven coming at you, slide under the
// knife, chase the corn when it is safe), so the frame is what a real game looks
// like and the same seed always gives the same frame. The caught scene's pilot
// is deliberately clumsy — it jumps too early and never slides, so the farmer
// catches it, as a hurried player would be caught.
import { STEP, TURKEY, TURKEY_X } from './config.js';
import { EVENT_OVER, KIND_KNIFE, KIND_OVEN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 26;
const ESCAPED_LIMIT_SECONDS = 240;
const CAUGHT_LIMIT_SECONDS = 600;

/**
 * The clumsy pilot for the caught scene: it jumps far too early, so it lands
 * on the obstacle it meant to clear, and it never slides under a knife.
 * A hurried player, caught out — dead by about 200 m.
 */
function clumsyPilot(state) {
  const player = state.player;
  let nearest = null;
  let nearestX = Infinity;
  for (const item of state.obstacles) {
    if (!item.active) continue;
    if (item.x + item.width < TURKEY_X - 10) continue;
    if (item.x < nearestX) {
      nearestX = item.x;
      nearest = item;
    }
  }
  if (!nearest || nearest.kind === KIND_KNIFE) return { jump: false, slide: false };
  const secondsAway = (nearest.x - (TURKEY_X + TURKEY.width)) / state.speed;
  const lead = nearest.kind === KIND_OVEN ? 0.45 : 0.55;
  if (player.onGround && secondsAway < lead && secondsAway > -0.02) {
    return { jump: true, slide: false };
  }
  return { jump: false, slide: false };
}

/**
 * The autopilot: look at the nearest obstacle ahead and decide jump / slide /
 * nothing. `skill` is how early it reacts (seconds of warning it needs): a
 * good pilot reacts early, a clumsy one late.
 */
function autopilot(state, skill) {
  const player = state.player;
  let nearest = null;
  let nearestX = Infinity;
  for (const item of state.obstacles) {
    if (!item.active) continue;
    if (item.x + item.width < TURKEY_X - 10) continue;
    if (item.x < nearestX) {
      nearestX = item.x;
      nearest = item;
    }
  }
  if (!nearest) return { jump: false, slide: false };
  const distanceTo = nearest.x - (TURKEY_X + TURKEY.width);
  const speed = state.speed;
  const secondsAway = distanceTo / speed;
  if (nearest.kind === KIND_KNIFE) {
    // Slide under the knife once it is close, and stay down until its tail
    // has passed the turkey — popping up early is how turkeys get carved.
    const trailing = nearest.x + nearest.width;
    if (trailing > TURKEY_X - 10 && secondsAway < 0.55 * skill + 0.2) {
      return { jump: false, slide: true };
    }
    return { jump: false, slide: false };
  }
  // Fence or oven: jump late, so the turkey is still high while the whole
  // obstacle passes under it — jumping early lands on its trailing edge.
  // An oven is taller, so its jump starts a touch earlier than a fence's.
  // A clumsy pilot jumps later still. A fence can still be cleared with a
  // jump at the very last instant; an oven cannot.
  const lead = (nearest.kind === KIND_OVEN ? 0.26 : 0.32) - (1 - skill) * 0.12;
  const latest = nearest.kind === KIND_OVEN ? -0.02 : -0.1;
  if (player.onGround && secondsAway < lead && secondsAway > latest) {
    return { jump: true, slide: false };
  }
  return { jump: false, slide: false };
}

/**
 * Set `world` to the named scene (start, play, escaped or caught; any other
 * name is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'escaped' && name !== 'caught' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { jump: false, slide: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 1240 };
  }
  if (name === 'escaped') {
    for (let i = 0; i < ESCAPED_LIMIT_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(world.state, 1.15), false);
      if (events & EVENT_OVER) break;
    }
    if (!world.state.escaped) world.forceEscape();
    return { screen: SCREEN_OVER, best: Math.floor(world.state.score) };
  }
  if (name === 'caught' || name === 'end') {
    for (let i = 0; i < CAUGHT_LIMIT_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, clumsyPilot(world.state), false);
      if (events & EVENT_OVER) break;
    }
    if (!world.state.over) world.forceCaught();
    return { screen: SCREEN_OVER, best: Math.floor(world.state.score) };
  }
  // play: a good pilot surviving mid-run, farmer close behind for drama.
  // Retry with a keener pilot (and, if needed, a fresh seed) until one run
  // survives the whole stretch; the cover must show action, not an end screen.
  const skills = [1.0, 1.15, 1.3, 1.45];
  for (let attempt = 0; attempt < skills.length; attempt += 1) {
    world.reset();
    let over = false;
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(world.state, skills[attempt]), false);
      if (events & EVENT_OVER) {
        over = true;
        break;
      }
    }
    if (!over) {
      // Stage the farmer close behind for the cover: the chase must read.
      if (world.state.gap > 170) world.state.gap = 140;
      return { screen: SCREEN_PLAY, best: Math.floor(world.state.score) };
    }
  }
  // No pilot survived: keep the last run's action frame, but revive the
  // turkey in place so the shot still shows a live run.
  world.state.over = false;
  world.state.escaped = false;
  world.state.lives = 3;
  world.state.gap = Math.max(world.state.gap, 200);
  world.state.player.invulnerable = 0;
  return { screen: SCREEN_PLAY, best: Math.floor(world.state.score) };
}
