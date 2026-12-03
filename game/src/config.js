// Ember Rush GP: every number that tunes the game lives here — the three tracks, the
// three cars, the race format and the physics constants. Nothing here reads the network.
export const STEP = 1 / 60;
export const LAPS = 3;
export const RACERS = 8;

/** World units are metres; a car is ~4.4 long. Speeds are m/s (shown as km/h x3.6). */
export const CAR = {
  length: 4.6,
  width: 2.2,
  /** Steering rate at full lock, radians per second at low speed. */
  steerRate: 2.6,
  /** Lateral grip: how fast the car sheds sideways slide (per second). */
  grip: 8.0,
  driftGrip: 2.4,
  /** Off-track drag and top-speed factor. */
  offRoadDrag: 1.6,
  offRoadTop: 0.45,
};

/** The three cars: same chassis, different trade-offs, so each plays differently. */
export const CARS = [
  {
    id: 'comet',
    name: 'Comet GT',
    tag: 'Balanced all-rounder',
    color: '#ffcf3d',
    dark: '#c78d00',
    topSpeed: 62,
    accel: 27,
    brake: 46,
    grip: 1.0,
    steer: 1.0,
  },
  {
    id: 'falcon',
    name: 'Falcon S',
    tag: 'Top speed, loose tail',
    color: '#38b6ff',
    dark: '#0b6fc4',
    topSpeed: 69,
    accel: 22,
    brake: 42,
    grip: 0.82,
    steer: 1.12,
  },
  {
    id: 'terra',
    name: 'Terra X',
    tag: 'Grippy, launches hard',
    color: '#7dff5e',
    dark: '#2f9e2e',
    topSpeed: 56,
    accel: 32,
    brake: 52,
    grip: 1.25,
    steer: 0.92,
  },
];

/** Opponent names and colours. The player always drives the car they picked. */
export const RIVALS = [
  { name: 'Vex', color: '#ff5d5d', dark: '#b32020' },
  { name: 'Mira', color: '#ff8ad8', dark: '#c24a9e' },
  { name: 'Juno', color: '#b78cff', dark: '#6d3fd4' },
  { name: 'Kip', color: '#ff9a3d', dark: '#c25e00' },
  { name: 'Rook', color: '#5efff0', dark: '#0d9c8c' },
  { name: 'Sable', color: '#e8e8e8', dark: '#8a8a8a' },
  { name: 'Nova', color: '#ff5d8f', dark: '#b3204d' },
];

/**
 * A track is a closed loop of control points the spline runs through, plus its look:
 * terrain colour, asphalt, curb colours and decoration. The shape is the identity — a
 * screenshot of one track should not be mistaken for another.
 */
export const TRACKS = [
  {
    id: 'sunset',
    name: 'Sunset Loop',
    tag: 'Flowing desert ring, one hard hairpin',
    width: 15,
    ground: '#c97e3f',
    groundDark: '#b26a2e',
    asphalt: '#3a3f4a',
    asphaltEdge: '#2c303a',
    line: '#e8e4d2',
    curbA: '#e8402f',
    curbB: '#f5f0e6',
    decor: 'cactus',
    /** Control points, metres, y down. A long main straight, an S, a hairpin. */
    points: [
      [0, -330], [260, -330], [470, -260], [540, -120], [430, 10],
      [300, 60], [330, 210], [180, 330], [-60, 350], [-260, 300],
      [-420, 200], [-520, 40], [-470, -140], [-300, -280],
    ],
  },
  {
    id: 'harbor',
    name: 'Neon Harbor',
    tag: 'Tight night street circuit, 90-degree corners',
    width: 13,
    ground: '#141a2e',
    groundDark: '#0e1222',
    asphalt: '#232838',
    asphaltEdge: '#161a28',
    line: '#ffd94d',
    curbA: '#19c2ff',
    curbB: '#f5f0e6',
    decor: 'lamp',
    points: [
      [-420, -260], [120, -260], [330, -260], [430, -160], [430, 60],
      [300, 140], [300, 300], [120, 300], [40, 180], [-140, 180],
      [-220, 300], [-420, 300], [-460, 120], [-460, -120],
    ],
  },
  {
    id: 'ridge',
    name: 'Pine Ridge',
    tag: 'Winding forest climb, blind crests',
    width: 14,
    ground: '#2e6b34',
    groundDark: '#245628',
    asphalt: '#33373f',
    asphaltEdge: '#262a31',
    line: '#f2ead8',
    curbA: '#f5f0e6',
    curbB: '#2e6b34',
    decor: 'pine',
    points: [
      [0, -300], [240, -300], [420, -180], [380, 0], [480, 160],
      [300, 300], [80, 260], [-40, 340], [-280, 300], [-420, 140],
      [-340, -40], [-460, -180], [-260, -300],
    ],
  },
];

/** Nitro pads: distance along the track (fraction of lap) and lateral offset. */
export const NITRO_PADS = [
  { at: 0.18, off: -4 },
  { at: 0.42, off: 4 },
  { at: 0.66, off: -4 },
  { at: 0.88, off: 0 },
];

export const BEST_KEY = 'ember-rush-gp-best';
