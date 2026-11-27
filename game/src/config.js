// Gobble Dash — every tuning number and colour in one place.
//
// The playfield is a fixed 1280x720 logical area. The renderer scales it to
// the window, so no rule below depends on the screen size. The turkey runs
// left to right through a farm at dusk; the farmer chases from the left and
// the forest gate at 1500 metres is the escape.

export const FIELD = { width: 1280, height: 720, groundY: 640 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Pixels the turkey covers per metre of escape distance. */
export const PX_PER_METRE = 50;

/** How far the turkey must run to reach the forest gate and escape. */
export const GOAL_METRES = 1500;

export const TURKEY = {
  /** Fixed screen x of the turkey; the world scrolls past it. */
  x: 300,
  /** Body size standing up (hitbox). */
  width: 64,
  height: 78,
  /** Hitbox while ducking under a thrown knife. */
  duckHeight: 44,
  /** Horizontal speed of the scrolling world at the start, px/s. */
  speedStart: 380,
  /** Extra world speed gained per 100 metres, px/s. */
  speedPer100m: 22,
  /** World speed cap, px/s. */
  speedMax: 680,
  /** Downward pull while airborne, px/s^2. */
  gravity: 2500,
  /** First jump: strong enough to clear the oven. */
  jumpVelocity: -920,
  /** Second jump in the air: a short correction hop, not a full second
      jump — a big one keeps the turkey airborne so long it lands on the
      next obstacle instead. */
  doubleJumpVelocity: -560,
  /** Extra downward pull while ducking in the air (fast fall). */
  fastFall: 1600,
  /** Seconds of flashing invulnerability after a hit. */
  invulnerable: 1.6,
  /** Speed penalty right after a hit, px/s, easing back over a second. */
  hitSlowdown: 170,
};

export const LIVES = 3;

/** How close the farmer gets (0..1) before the turkey is caught. */
export const THREAT = {
  /** Threat added by one hit (obstacle, oven or knife). */
  perHit: 0.34,
  /** Threat that bleeds away per second of clean running. */
  decayPerSecond: 0.018,
  /** Threat the farmer gains per second while the turkey dawdles. */
  creepPerSecond: 0.0,
  /** Screen x of the farmer when the threat is 0 (well behind). */
  farmerXFar: -140,
  /** Screen x of the farmer when the threat is 1 (on top of the turkey). */
  farmerXNear: 236,
};

export const OBSTACLE = {
  /** Seconds between obstacle spawns at the start; shrinks as speed rises. */
  intervalStart: 1.25,
  intervalMin: 0.85,
  /** How much the interval shrinks per 100 metres. */
  intervalPer100m: 0.035,
  /** Spawn x just past the right edge. */
  spawnX: 1360,
};

/** The three things on the ground to jump: hay bale, fence, oven. */
export const OBSTACLES = {
  hay: { width: 74, height: 66, weight: 3 },
  fence: { width: 46, height: 92, weight: 3 },
  oven: { width: 88, height: 100, weight: 2, hot: true },
};

export const KNIFE = {
  /** Seconds between knife throws at the start; throws get more frequent. */
  intervalStart: 3.4,
  intervalMin: 2.2,
  intervalPer100m: 0.09,
  /** Flight speed of a thrown knife, px/s (plus the world's scroll). */
  speed: 520,
  width: 46,
  height: 14,
  /** Height band the knife flies in: the turkey's standing chest. */
  flyY: 566,
  /** Seconds of warning (farmer raises his arm, "!" shows) before a throw. */
  windup: 0.55,
};

export const PICKUP = {
  corn: { size: 26, points: 10 },
  feather: { size: 30, points: 50 },
  /** Chance a corn arc is a golden feather instead. */
  featherChance: 0.12,
  /** Seconds between pickup arcs. */
  interval: 2.1,
};

export const SCORE = {
  /** Points per metre run. */
  perMetre: 1,
  /** Bonus for escaping, plus 5 points per second under 3 minutes. */
  escapeBonus: 500,
};

export const PALETTE = {
  skyTop: '#2b1d4e',
  skyMid: '#b34a5e',
  skyLow: '#f08a3c',
  sun: '#ffd97a',
  sunGlow: 'rgba(255, 217, 122, 0.35)',
  cloud: 'rgba(255, 214, 180, 0.55)',
  hillFar: '#5c3a5e',
  hillNear: '#43305a',
  barn: '#4a2c33',
  barnRoof: '#33202a',
  tree: '#2e4034',
  treeDark: '#243528',
  ground: '#7a5230',
  dirt: '#8a5f36',
  grass: '#5d7a3a',
  grassDark: '#4a6330',
  fenceWood: '#6b4a2f',
  turkeyBody: '#8a5a30',
  turkeyDark: '#6e4522',
  tail: ['#a0522d', '#c96a2e', '#e8a33c', '#7a3a1e'],
  head: '#e8e0d0',
  beak: '#e8a33c',
  wattle: '#d43d2a',
  leg: '#e8a33c',
  farmerShirt: '#3a6ea5',
  farmerOveralls: '#2c4a6b',
  farmerSkin: '#e8b88a',
  farmerHat: '#c9a227',
  ovenBody: '#26262e',
  ovenGlow: '#ff7a2a',
  knifeBlade: '#d7dde6',
  knifeHandle: '#5a3a22',
  corn: '#f2c94c',
  cornHusk: '#5d7a3a',
  feather: '#ffd97a',
  panel: 'rgba(20, 14, 32, 0.82)',
  panelEdge: '#e8a33c',
  text: '#fdf6e3',
  muted: '#d8c9a8',
  danger: '#ff5a4a',
  good: '#7ddc7d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-dash.best';
