// Gobble Dash — the simulation. A side-scrolling runner: the turkey holds a
// fixed screen x while the farm scrolls past, jumps hay bales, fences and
// ovens, ducks the farmer's thrown carving knives, and grabs corn on the
// way to the forest gate 1500 metres out. The farmer closes in with every
// hit; three hits (or the farmer catching up) ends the run caught.
//
// The world advances in fixed 1/60 s steps and is fully deterministic for a
// seed: the same seed always spawns the same farm, which is what makes the
// screenshot scenes reproducible.

import {
  FIELD,
  STEP,
  PX_PER_METRE,
  GOAL_METRES,
  TURKEY,
  LIVES,
  THREAT,
  OBSTACLE,
  OBSTACLES,
  KNIFE,
  PICKUP,
  SCORE,
} from './config.js';
import { createRandom, pickWeighted, range, intRange } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_ESCAPED = 4;
export const EVENT_CORN = 8;
export const EVENT_FEATHER = 16;
export const EVENT_THROW = 32;
export const EVENT_JUMP = 64;
export const EVENT_DOUBLE_JUMP = 128;

const OBSTACLE_KINDS = [
  { kind: 'hay', weight: OBSTACLES.hay.weight },
  { kind: 'fence', weight: OBSTACLES.fence.weight },
  { kind: 'oven', weight: OBSTACLES.oven.weight },
];

/** A fresh world for `seed`; call `reset()` before the first step. */
export function createWorld(seed) {
  const random = createRandom(seed);
  const state = {
    seed,
    time: 0,
    distancePx: 0,
    distanceM: 0,
    score: 0,
    bonusPoints: 0,
    lives: LIVES,
    threat: 0,
    speed: TURKEY.speedStart,
    slowTimer: 0,
    over: false,
    escaped: false,
    cause: null,
    turkey: {
      x: TURKEY.x,
      y: FIELD.groundY - TURKEY.height,
      vy: 0,
      jumpsUsed: 0,
      ducking: false,
      invulnerable: 0,
      runPhase: 0,
      grounded: true,
    },
    farmer: {
      windup: 0,
      throwTimer: 2.2,
      armUp: 0,
    },
    // Whether the jump control was held on the previous step, so a held
    // jump is one press: holding it must not spend the double jump too.
    prevJump: false,
    obstacles: [],
    knives: [],
    pickups: [],
    obstacleTimer: 1.4,
    pickupTimer: 1.0,
    best: 0,
  };

  function groundTop(height) {
    return FIELD.groundY - height;
  }

  function currentSpeed() {
    const grown =
      TURKEY.speedStart + TURKEY.speedPer100m * (state.distanceM / 100);
    const capped = Math.min(grown, TURKEY.speedMax);
    const slowed = state.slowTimer > 0 ? capped - TURKEY.hitSlowdown : capped;
    return Math.max(240, slowed);
  }

  function spawnObstacle() {
    const picked = pickWeighted(random, OBSTACLE_KINDS);
    const spec = OBSTACLES[picked.kind];
    // Never spawn closer behind the previous obstacle than one jump's
    // travel: the arrival gap between two obstacles must stay longer
    // than a jump's airtime, or the turkey would still be landing from
    // the first when the second arrives and could not jump it in time.
    // (Spawn-x jitter and the rising speed would otherwise squeeze the
    // arrival gap below the jump's airtime at high speed.)
    const last = state.obstacles[state.obstacles.length - 1];
    const minGap = 600;
    const x = Math.max(
      OBSTACLE.spawnX + range(random, 0, 60),
      last ? last.x + minGap : -Infinity,
    );
    state.obstacles.push({
      kind: picked.kind,
      x,
      width: spec.width,
      height: spec.height,
      hot: Boolean(spec.hot),
      passed: false,
    });
    const interval = Math.max(
      OBSTACLE.intervalMin,
      OBSTACLE.intervalStart - OBSTACLE.intervalPer100m * (state.distanceM / 100),
    );
    state.obstacleTimer = interval * range(random, 0.85, 1.2);
  }

  function spawnPickups() {
    const feather = random() < PICKUP.featherChance;
    const count = feather ? 1 : intRange(random, 3, 5);
    const arc = random() < 0.55;
    const baseX = OBSTACLE.spawnX + range(random, 0, 100);
    for (let i = 0; i < count; i += 1) {
      const x = baseX + i * 48;
      let y;
      if (feather) {
        y = FIELD.groundY - 190;
      } else if (arc) {
        const t = count === 1 ? 0.5 : i / (count - 1);
        y = FIELD.groundY - 46 - Math.sin(t * Math.PI) * 118;
      } else {
        y = FIELD.groundY - 34;
      }
      state.pickups.push({
        kind: feather ? 'feather' : 'corn',
        x,
        y,
        size: feather ? PICKUP.feather.size : PICKUP.corn.size,
        taken: false,
        bob: random() * Math.PI * 2,
      });
    }
    state.pickupTimer = PICKUP.interval * range(random, 0.9, 1.3);
  }

  function throwKnife() {
    const farmerX = farmerScreenX();
    state.knives.push({
      x: farmerX + 70,
      y: KNIFE.flyY,
      width: KNIFE.width,
      height: KNIFE.height,
      spin: 0,
    });
    const interval = Math.max(
      KNIFE.intervalMin,
      KNIFE.intervalStart - KNIFE.intervalPer100m * (state.distanceM / 100),
    );
    state.farmer.throwTimer = interval * range(random, 0.9, 1.2);
    state.farmer.windup = 0;
    state.farmer.armUp = 0;
  }

  /** Screen x of the farmer, from how close the threat meter says he is. */
  function farmerScreenX() {
    const t = Math.min(1, Math.max(0, state.threat));
    return THREAT.farmerXFar + (THREAT.farmerXNear - THREAT.farmerXFar) * t;
  }

  function overlaps(a, b) {
    return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
  }

  function turkeyBox() {
    const turkey = state.turkey;
    const height = turkey.ducking ? TURKEY.duckHeight : TURKEY.height;
    // turkey.y is already the top of the current-height box (standing or
    // crouched), so the box starts there: no extra offset.
    return { x: turkey.x + 6, y: turkey.y, width: TURKEY.width - 12, height };
  }

  function hit() {
    const turkey = state.turkey;
    state.lives -= 1;
    state.threat = Math.min(1, state.threat + THREAT.perHit);
    turkey.invulnerable = TURKEY.invulnerable;
    state.slowTimer = 1.0;
    state.speed = currentSpeed();
    if (state.lives <= 0 || state.threat >= 1) {
      state.over = true;
      state.cause = 'caught';
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function reset() {
    // The generator keeps its place, so a fresh world (new seed) is what
    // replays identically; a mid-session restart just plays a new farm.
    state.time = 0;
    state.distancePx = 0;
    state.distanceM = 0;
    state.score = 0;
    state.bonusPoints = 0;
    state.lives = LIVES;
    state.threat = 0;
    state.speed = TURKEY.speedStart;
    state.slowTimer = 0;
    state.over = false;
    state.escaped = false;
    state.cause = null;
    state.turkey.y = FIELD.groundY - TURKEY.height;
    state.turkey.vy = 0;
    state.turkey.jumpsUsed = 0;
    state.turkey.ducking = false;
    state.turkey.invulnerable = 0;
    state.turkey.runPhase = 0;
    state.turkey.grounded = true;
    state.farmer.windup = 0;
    state.farmer.throwTimer = 2.2;
    state.farmer.armUp = 0;
    state.prevJump = false;
    state.obstacles.length = 0;
    state.knives.length = 0;
    state.pickups.length = 0;
    state.obstacleTimer = 1.4;
    state.pickupTimer = 1.0;
  }

  /**
   * Advance one fixed step. `input` is { jump: boolean (edge), duck: boolean
   * (held) }. `attract` scrolls the farm with no danger, for the title
   * screen. Returns an event bitmask.
   */
  function step(dt, input, attract) {
    if (state.over) return 0;
    let events = 0;
    state.time += dt;
    const turkey = state.turkey;

    if (attract) {
      // Title screen: the turkey runs in place and the farm drifts by.
      state.distancePx += TURKEY.speedStart * 0.45 * dt;
      turkey.runPhase += dt * 11;
      return 0;
    }

    state.speed = currentSpeed();
    if (state.slowTimer > 0) state.slowTimer -= dt;
    state.distancePx += state.speed * dt;
    state.distanceM = state.distancePx / PX_PER_METRE;
    state.score = Math.floor(state.distanceM) * SCORE.perMetre + state.bonusPoints;

    // --- Turkey vertical movement -----------------------------------------
    const height = input.duck && turkey.grounded ? TURKEY.duckHeight : TURKEY.height;
    turkey.ducking = input.duck && turkey.grounded;
    // Crouching drops the turkey to the lower floor at once: without the
    // snap it would fall 34 px with grounded=false, pop back up the next
    // step, and flicker between standing and ducking.
    if (turkey.ducking && turkey.y < groundTop(height)) turkey.y = groundTop(height);
    const jumpPressed = input.jump && !state.prevJump;
    state.prevJump = input.jump;
    if (jumpPressed) {
      if (turkey.grounded) {
        turkey.vy = TURKEY.jumpVelocity;
        turkey.jumpsUsed = 1;
        turkey.grounded = false;
        turkey.ducking = false;
        events |= EVENT_JUMP;
      } else if (turkey.jumpsUsed === 1) {
        turkey.vy = TURKEY.doubleJumpVelocity;
        turkey.jumpsUsed = 2;
        events |= EVENT_DOUBLE_JUMP;
      }
    }
    const gravity = TURKEY.gravity + (input.duck && !turkey.grounded ? TURKEY.fastFall : 0);
    turkey.vy += gravity * dt;
    turkey.y += turkey.vy * dt;
    const floor = groundTop(height);
    if (turkey.y >= floor) {
      turkey.y = floor;
      turkey.vy = 0;
      turkey.grounded = true;
      turkey.jumpsUsed = 0;
    } else {
      turkey.grounded = false;
    }
    turkey.runPhase += dt * (turkey.grounded ? state.speed / 34 : 4);
    if (turkey.invulnerable > 0) turkey.invulnerable -= dt;

    // --- Spawning ----------------------------------------------------------
    state.obstacleTimer -= dt;
    if (state.obstacleTimer <= 0) spawnObstacle();
    state.pickupTimer -= dt;
    if (state.pickupTimer <= 0) spawnPickups();

    // --- The farmer's knives ----------------------------------------------
    // Fair throws only: the farmer waits until the turkey is on the ground
    // with no obstacle right in front of it, so a knife never arrives in
    // the same breath as an obstacle the turkey must jump.
    const farmer = state.farmer;
    if (farmer.windup > 0) {
      farmer.windup -= dt;
      farmer.armUp = Math.max(0, farmer.windup);
      if (farmer.windup <= 0) {
        throwKnife();
        events |= EVENT_THROW;
      }
    } else {
      farmer.throwTimer -= dt;
      if (farmer.throwTimer <= 0) {
        let gap = Infinity;
        for (const obstacle of state.obstacles) {
          gap = Math.min(gap, obstacle.x - (TURKEY.x + TURKEY.width));
        }
        if (turkey.grounded && gap > 260) farmer.windup = KNIFE.windup;
        else farmer.throwTimer = 0.4;
      }
    }

    // --- Scroll everything left --------------------------------------------
    for (const obstacle of state.obstacles) obstacle.x -= state.speed * dt;
    for (const pickup of state.pickups) {
      pickup.x -= state.speed * dt;
      pickup.bob += dt * 4;
    }
    for (const knife of state.knives) {
      // A thrown knife flies forward across the screen at its own speed,
      // on top of the scrolling world: it has to gain on the turkey.
      knife.x += KNIFE.speed * dt;
      knife.spin += dt * 14;
    }
    state.obstacles = state.obstacles.filter((o) => o.x + o.width > -80);
    state.pickups = state.pickups.filter((p) => p.x + p.size > -40 && !p.taken);
    state.knives = state.knives.filter((k) => k.x < FIELD.width + 120);

    // --- Collisions ---------------------------------------------------------
    const box = turkeyBox();
    const vulnerable = turkey.invulnerable <= 0;
    if (vulnerable) {
      for (const obstacle of state.obstacles) {
        const ob = { x: obstacle.x + 4, y: FIELD.groundY - obstacle.height, width: obstacle.width - 8, height: obstacle.height };
        if (overlaps(box, ob)) {
          events |= hit();
          break;
        }
      }
    }
    if (vulnerable && !state.over) {
      for (const knife of state.knives) {
        if (overlaps(box, knife)) {
          events |= hit();
          break;
        }
      }
    }
    if (!state.over) {
      for (const pickup of state.pickups) {
        if (pickup.taken) continue;
        const pb = { x: pickup.x, y: pickup.y, width: pickup.size, height: pickup.size };
        if (overlaps(box, pb)) {
          pickup.taken = true;
          const points = pickup.kind === 'feather' ? PICKUP.feather.points : PICKUP.corn.points;
          state.bonusPoints += points;
          state.score += points;
          events |= pickup.kind === 'feather' ? EVENT_FEATHER : EVENT_CORN;
        }
      }
    }

    // --- The farmer creeps closer when the turkey is hurt -------------------
    if (!state.over) {
      state.threat = Math.max(0, state.threat - THREAT.decayPerSecond * dt);
      if (state.threat >= 1) {
        state.over = true;
        state.cause = 'caught';
        events |= EVENT_OVER;
      }
    }

    // --- The forest gate -----------------------------------------------------
    if (!state.over && state.distanceM >= GOAL_METRES) {
      state.over = true;
      state.escaped = true;
      state.cause = 'escaped';
      const timeBonus = Math.max(0, Math.floor(180 - state.time)) * 5;
      state.bonusPoints += SCORE.escapeBonus + timeBonus;
      state.score += SCORE.escapeBonus + timeBonus;
      events |= EVENT_OVER | EVENT_ESCAPED;
    }

    return events;
  }

  return { state, step, reset, farmerScreenX };
}
