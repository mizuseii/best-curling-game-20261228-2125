// Lantern House Curling Club — shared constants for the sheet, the stones
// and the match. Everything is in canvas pixels on a 1280x720 stage; the
// sheet runs left (hack) to right (house) so a throw reads like a journey
// down a lantern-lit club rink.

export const W = 1280;
export const H = 720;

// Sheet geometry. The house centre (the tee / button) sits right of centre
// so the long slide from the hack gets most of the stage.
export const SHEET = {
  left: 84,          // behind the hack
  right: 1196,       // boards behind the house
  top: 104,          // side line (stones crossing it are out of play)
  bottom: 616,
  hackX: 168,        // delivery hack
  hackY: 360,
  nearHogX: 438,     // release line decoration
  farHogX: 796,      // a thrown stone must cross this line (hog rule)
  teeX: 1012,        // house centre
  teeY: 360,
  backX: 1152,       // back line behind the house
  centerY: 360,
};

// House rings, outside in: the real 12 / 8 / 4 foot circles and the button.
export const RINGS = [
  { feet: 12, r: 112, fill: '#1d6f7a', label: '12 ft' },
  { feet: 8, r: 75, fill: '#eef3ec', label: '8 ft' },
  { feet: 4, r: 38, fill: '#b3352f', label: '4 ft' },
  { feet: 1, r: 15, fill: '#f4e9cf', label: 'button' },
];
export const HOUSE_R = RINGS[0].r;

export const STONE_R = 16;
export const STONES_PER_END = 8;   // eight stones a side, every end
export const ENDS = 4;             // a four-end club match
export const SHOT_CALLS = ['Draw', 'Guard', 'Takeout']; // the 3 shot calls

// Physics tuning, in px and seconds. Friction is a constant deceleration
// (pebbled ice), curl is a sideways acceleration that grows as the stone
// slows, and sweeping cuts both. A draw to the button from the hack needs
// roughly sqrt(2 * FRICTION * 844) ~= 325 px/s.
export const PHYS = {
  friction: 62,        // px/s^2 of deceleration on clean ice
  sweepFriction: 0.68, // multiplier while the brushes are down
  curlAccel: 12.5,     // peak sideways px/s^2 late in the slide (~45 px of bend on a draw)
  sweepCurl: 0.45,     // sweeping straightens the line
  restitution: 0.93,   // granite on granite is lively
  stopSpeed: 4,        // below this a stone is at rest
  minThrow: 150,       // px/s at zero weight on the meter
  maxThrow: 545,       // px/s at full weight (a firm takeout)
  chargeTime: 1.55,    // seconds to fill the weight meter
};

export const TEAMS = [
  {
    id: 0, name: 'LANTERN', short: 'YOU',
    body: '#17707c', bodyDark: '#0d4a54', handle: '#f2a63b', handleDark: '#c67c1d',
    ink: '#0e4b54',
  },
  {
    id: 1, name: 'CRIMSON', short: 'AI SKIP',
    body: '#b3352f', bodyDark: '#7e211d', handle: '#f4e9cf', handleDark: '#cbb98d',
    ink: '#7e211d',
  },
];

// Deterministic RNG (mulberry32) so ?seed= poses and tests repeat exactly.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

// Weight (0..1 on the meter) to launch speed, and back again.
export const weightToSpeed = (w) => PHYS.minThrow + clamp(w, 0, 1) * (PHYS.maxThrow - PHYS.minThrow);
export const speedToWeight = (s) => clamp((s - PHYS.minThrow) / (PHYS.maxThrow - PHYS.minThrow), 0, 1);

// The speed that stops a stone after travelling `d` px on clean ice —
// the skip's rule of thumb, used for shot-call hints and the AI.
export const speedForDistance = (d) => Math.sqrt(2 * PHYS.friction * Math.max(0, d));

// Is a point inside the free guard zone? Between the far hog line and the
// tee line, outside the house. Guards there get early-end protection.
export function inFreeGuardZone(x, y) {
  if (x <= SHEET.farHogX || x >= SHEET.teeX) return false;
  return dist(x, y, SHEET.teeX, SHEET.teeY) > HOUSE_R;
}

export function inHouse(x, y) {
  // A stone counts if any part of it touches the 12-foot ring.
  return dist(x, y, SHEET.teeX, SHEET.teeY) - STONE_R <= HOUSE_R;
}

export const RULES_TEXT = [
  '4 ends, 8 stones a side each end. Closest stone to the button scores;',
  'only one team scores per end, one point per stone closer than the',
  "opponent's best. The team that loses an end throws last (the hammer)",
  'next end; a blank end (nobody scores) keeps the hammer where it is.',
  'Hog rule: a thrown stone that stops short of the far hog line without',
  'touching another stone is removed. Free guard zone: before the fifth',
  'stone of an end, an opponent guard between hog line and tee (outside',
  'the house) cannot be removed from play — the shot is undone instead.',
  'Sweeping (hold Space / mouse / S) makes the stone run farther and',
  'straighter. Tied after 4 ends? One extra end decides it.',
];
