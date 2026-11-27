// The screenshot scenes behind ?shot=start|play|chase|end. Each one plays
// the real rules forward from a fresh world for a fixed stretch, steered by
// a simple autopilot, so the frame is what a short game really looks like
// and the same seed always gives the same frame.
//
// The autopilot looks at the nearest danger ahead: it jumps the moment an
// obstacle is one hop away, ducks while a knife is close, and otherwise
// keeps running. Its horizon is the skill knob: a long horizon plays well,
// a short one plays like a hurried player and gets caught.

import { FIELD, STEP, TURKEY, KNIFE } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 21;
const CHASE_SECONDS = 34;
const END_LIMIT_SECONDS = 260;

const HORIZON_GOOD = 0.18;
const HORIZON_SLOPPY = 0.09;
const SAMPLE = 1 / 30;

/** The obstacle the turkey will meet next (or null). */
function nearestObstacle(state) {
  let best = null;
  let bestTime = Infinity;
  for (const obstacle of state.obstacles) {
    if (obstacle.x + obstacle.width < TURKEY.x) continue;
    const time = (obstacle.x - (TURKEY.x + TURKEY.width)) / Math.max(1, state.speed);
    if (time < bestTime) {
      bestTime = time;
      best = obstacle;
    }
  }
  return best;
}
function timeToObstacle(state) {
  const front = TURKEY.x + TURKEY.width;
  let best = Infinity;
  for (const obstacle of state.obstacles) {
    // Still a danger until its back edge has passed the turkey's rear:
    // the turkey can still land on it while crossing.
    if (obstacle.x + obstacle.width < TURKEY.x) continue;
    const gap = obstacle.x - front;
    const time = gap / Math.max(1, state.speed);
    if (time < best) best = time;
  }
  return best;
}

/** True when a knife is about to cross the turkey's chest. */
function knifeNear(state, windowSeconds) {
  for (const knife of state.knives) {
    // Gap from the knife's leading edge to the turkey's chest: negative
    // while it is crossing the turkey, so the duck lasts until the knife
    // has flown all the way past (leading edge past the turkey's far side).
    const gap = TURKEY.x - (knife.x + knife.width);
    if (gap > -(knife.width + TURKEY.width + 8) && gap < KNIFE.speed * windowSeconds) return true;
  }
  return false;
}

/**
 * One autopilot decision for this step: { jump, duck }. Exported so the
 * staging can be driven (and the pilot tested) from outside this module.
 * `horizon` is how far ahead it plans; `ducks` lets it duck under knives.
 * The jump is timed late on purpose: a jump fires about a fifth of a
 * second before the obstacle, so the turkey is still high while its whole
 * body crosses the obstacle — an early jump lands on top of an oven.
 */
export function autopilot(state, horizon, ducks) {
  const turkey = state.turkey;
  const time = timeToObstacle(state);
  if (!turkey.grounded) {
    // Falling toward a TALL obstacle with the feet about to clip its top:
    // spend the double jump to lift clear of the back edge. (A single
    // jump alone cannot carry the turkey over a wide oven at low speed,
    // so the save has to wait until the turkey is actually falling onto
    // it — firing it right after the first jump would waste it.) Low
    // obstacles never get the save: a single jump clears them, and the
    // extra airtime would only land the turkey on the next one.
    if (turkey.jumpsUsed === 1 && turkey.vy > 0) {
      const obstacle = nearestObstacle(state);
      if (obstacle && obstacle.height >= 90) {
        const feet = turkey.y + TURKEY.height;
        const top = FIELD.groundY - obstacle.height;
        const frontGap = obstacle.x - (TURKEY.x + TURKEY.width);
        const stillAhead = obstacle.x + obstacle.width > TURKEY.x;
        if (frontGap < 30 && stillAhead && feet > top - 24) {
          return { jump: true, duck: false };
        }
      }
    }
    return { jump: false, duck: false };
  }
  // A knife is on its way — or the farmer is winding up to throw one —
  // and no obstacle demands a jump right now: duck under it instead of
  // jumping into it.
  const knifeComing = ducks && (knifeNear(state, 0.85) || state.farmer.windup > 0);
  if (knifeComing && time > 0.3) return { jump: false, duck: true };
  if (time <= horizon) return { jump: true, duck: false };
  return { jump: false, duck: false };
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Unknown names stage the title scene. The staged frame is a still, so
 * the turkey's post-hit blink is cleared: a frozen blink could otherwise
 * hide the turkey from its own screenshot.
 */
export function stageShot(name, world) {
  const staged = (screen) => {
    // A staged frame is a still: clear the post-hit blink so the turkey
    // is always visible in its own screenshot, whichever frame it is.
    world.state.turkey.invulnerable = 0;
    return { screen };
  };
  world.reset();
  if (name !== 'play' && name !== 'chase' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { jump: false, duck: false }, true);
    }
    return staged(SCREEN_TITLE);
  }

  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      const decision = autopilot(world.state, HORIZON_GOOD, true);
      world.step(STEP, decision, false);
      if (world.state.over) break;
    }
    return staged(world.state.over ? SCREEN_OVER : SCREEN_PLAY);
  }

  if (name === 'chase') {
    // A hurried player: short horizon, never ducks, so the farmer closes in.
    // Stop at two hits, or the moment the farmer is close enough to see
    // clearly — the frame should show the chase, not the aftermath.
    for (let i = 0; i < CHASE_SECONDS / STEP; i += 1) {
      const decision = autopilot(world.state, HORIZON_SLOPPY, false);
      world.step(STEP, decision, false);
      if (world.state.over) break;
      if (world.state.lives <= 1 || world.state.threat > 0.55) break;
    }
    return staged(world.state.over ? SCREEN_OVER : SCREEN_PLAY);
  }

  // 'end': a good pilot runs the whole escape, to the forest gate.
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    const decision = autopilot(world.state, HORIZON_GOOD, true);
    world.step(STEP, decision, false);
    if (world.state.over) break;
  }
  return staged(world.state.over ? SCREEN_OVER : SCREEN_PLAY);
}
