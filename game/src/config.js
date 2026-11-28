// Gobble Dash — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. The turkey runs in place
// at TURKEY_X while the farm scrolls past it from right to left.

export const FIELD = { width: 1280, height: 720, groundY: 612 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Metres of freedom: reach this distance and the turkey makes the forest. */
export const ESCAPE_DISTANCE = 1000;

export const TURKEY_X = 300;

export const TURKEY = {
  width: 66,
  height: 96,
  slideHeight: 52,
  jumpVelocity: 1050,
  gravity: 2400,
  slideSeconds: 0.55,
  invulnerable: 1.6,
};

export const FARMER = {
  width: 92,
  height: 148,
  /** Gap (px) between the farmer's front and the turkey when a run starts. */
  startGap: 300,
  /** Gap lost every time the turkey stumbles into something. */
  lungeOnHit: 95,
  /** Gap the farmer claws back every second, so dawdling is death. */
  creepPerSecond: 3.5,
  /** Gap won back by each corn cob (a tossed cob slows the old man down). */
  gapPerCorn: 7,
  maxGap: 340,
};

export const LIVES = 3;

export const SPEED = {
  start: 400,
  max: 760,
  /** Extra px/s gained per metre travelled. */
  rampPerMetre: 0.32,
};

/** Pixels of world scrolled per metre of distance. */
export const PX_PER_METRE = 46;

export const SPAWN = {
  /** Seconds between obstacle groups at the start; shrinks as the run goes on. */
  firstGap: 1.25,
  minGap: 1.0,
  gapShrinkPerMetre: 0.00035,
  cornGap: 1.9,
  cornJitter: 1.1,
};

export const OBSTACLE = {
  fence: { width: 34, height: 74 },
  oven: { width: 88, height: 118 },
  knife: { width: 92, height: 30, flyHeight: 96 },
};

export const SCORE = {
  perMetre: 1,
  corn: 25,
  dodge: 5,
  escapeBonus: 500,
};

/** How many obstacles, corn cobs, particles and popups can exist at once; pools are allocated once, at boot. */
export const POOL = { obstacles: 48, corn: 48, particles: 160, popups: 24 };

export const PALETTE = {
  backdrop: '#2b1a12',
  skyTop: '#3b2a55',
  skyMid: '#b34a4a',
  skyLow: '#f08a3c',
  sun: '#ffd76e',
  sunGlow: '#ff9e4f',
  hillFar: '#7a4a3a',
  hillNear: '#5d3a2c',
  ground: '#8a5a34',
  groundDark: '#6e4526',
  grass: '#c98a3d',
  barn: '#a03a28',
  barnRoof: '#6e2a1c',
  barnTrim: '#f2e3c2',
  tree: '#4a2e1e',
  leaf: '#c96a1e',
  leaf2: '#e8a33c',
  fence: '#7a4a26',
  hay: '#e8b64c',
  turkey: '#8a5230',
  turkeyDark: '#6e3f22',
  tail: ['#a0522d', '#d2691e', '#e8a33c', '#c94a2e'],
  head: '#dfe6f2',
  wattle: '#e5534b',
  beak: '#f2a93c',
  farmerShirt: '#3a6ea5',
  farmerOveralls: '#2e4a6e',
  farmerSkin: '#e8b88a',
  farmerHat: '#d9c27a',
  oven: '#3d3d46',
  ovenHot: '#ff7a2a',
  ovenDoor: '#22222a',
  knife: '#dfe4ec',
  knifeEdge: '#f8fafc',
  knifeHandle: '#4a2e1e',
  corn: '#f2c94c',
  cornHusk: '#7fae4a',
  panel: '#241610',
  panelEdge: '#e8a33c',
  text: '#fff3dc',
  muted: '#e8c9a0',
  danger: '#ff5a3c',
  good: '#9be15d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-dash.best';
