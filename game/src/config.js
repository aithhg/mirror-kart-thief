// Mirror Kart Thief — shared constants, difficulties, cups and the scale ledger.
// Every scale number the title advertises is derived from data in this repo:
//   2,592 races  = 24 circuits x 36 karts x 3 difficulties
//   864 medals   = 24 circuits x 36 karts (one medal slot per pairing)
//   96 corners   = 24 circuits x 4 named corners each

export const GAME_NAME = 'MIRROR KART THIEF';
export const MECHANISM_LINE = 'Every lap steals your steering — left becomes right.';
export const MECHANISM_LINE_2 = 'Win the cup driving your ghost\u2019s hands.';
export const SCALE_STRIP = '2,592 RACES \u00b7 24 CIRCUITS \u00b7 96 CORNERS \u00b7 36 KARTS \u00b7 864 MEDALS';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const ROAD_HALF_WIDTH = 86;
export const RACERS_PER_RACE = 8;
export const LAPS_PER_RACE = 3;
export const COUNTDOWN_SECONDS = 3.2;

// Three selectable difficulties. They change AI top speed, AI steering skill,
// rubber-band strength and how long the mirror curse lasts before a token
// is guaranteed to spawn near the player.
export const DIFFICULTIES = [
  {
    id: 'rookie', name: 'ROOKIE', tagline: 'Learn the mirror gently',
    aiTopSpeed: 0.74, aiSkill: 0.70, rubberBand: 0.18, aiItemRate: 0.25,
    tokenMercySeconds: 14, color: '#39ff9c',
  },
  {
    id: 'pro', name: 'PRO', tagline: 'The ghost drives back',
    aiTopSpeed: 0.83, aiSkill: 0.85, rubberBand: 0.12, aiItemRate: 0.5,
    tokenMercySeconds: 22, color: '#22d3ee',
  },
  {
    id: 'mirror', name: 'MIRROR MASTER', tagline: 'Left is right. Forever.',
    aiTopSpeed: 0.93, aiSkill: 1.0, rubberBand: 0.06, aiItemRate: 0.8,
    tokenMercySeconds: 30, color: '#ff2fb3',
  },
];

// Six cups of four circuits each: 6 x 4 = 24 circuits.
export const CUPS = [
  { id: 'neon', name: 'NEON CUP', color: '#22d3ee', glow: '#0e7490', blurb: 'Rain-slick downtown loops' },
  { id: 'magenta', name: 'MAGENTA CUP', color: '#ff2fb3', glow: '#9d174d', blurb: 'Arcade rooftops and glare' },
  { id: 'volt', name: 'VOLT CUP', color: '#facc15', glow: '#a16207', blurb: 'Power-station switchbacks' },
  { id: 'abyss', name: 'ABYSS CUP', color: '#818cf8', glow: '#3730a3', blurb: 'Harbour tunnels, no mercy' },
  { id: 'ember', name: 'EMBER CUP', color: '#fb923c', glow: '#9a3412', blurb: 'Foundry yards at dusk' },
  { id: 'phantom', name: 'PHANTOM CUP', color: '#a3e635', glow: '#3f6212', blurb: 'Where ghosts keep the cup' },
];

export const PALETTE = {
  asphalt: '#171a26',
  asphaltLight: '#232839',
  ground: '#0b0e18',
  groundGrid: '#141a2e',
  kerbA: '#ff2fb3',
  kerbB: '#f8fafc',
  edgeCyan: '#22d3ee',
  edgeMagenta: '#ff2fb3',
  ink: '#f8fafc',
  muted: '#94a3b8',
  panel: 'rgba(10, 13, 26, 0.82)',
  panelEdge: 'rgba(34, 211, 238, 0.55)',
  gold: '#fbbf24',
  silver: '#e2e8f0',
  bronze: '#f59e0b',
  ghost: '#67e8f9',
  danger: '#fb7185',
  good: '#39ff9c',
};

export const ITEM_KINDS = {
  token: { name: 'STEERING TOKEN', short: 'TOKEN', color: '#39ff9c', glyph: '\u21c4' },
  boost: { name: 'NEON BOOST', short: 'BOOST', color: '#facc15', glyph: '\u00bb' },
  shield: { name: 'MIRROR SHIELD', short: 'SHIELD', color: '#22d3ee', glyph: '\u25c8' },
  slick: { name: 'INK SLICK', short: 'SLICK', color: '#c084fc', glyph: '\u25cf' },
  star: { name: 'PHANTOM STAR', short: 'STAR', color: '#ff2fb3', glyph: '\u2605' },
};

// The countable scale of the game, computed from the data tables so the
// codex, the cover strip and the self-test can never disagree.
export function scaleLedger(counts) {
  const races = counts.circuits * counts.karts * counts.difficulties;
  const medals = counts.circuits * counts.karts;
  return { ...counts, races, medals };
}

export function formatRaceTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

export function ordinal(n) {
  const suffix = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (suffix[(v - 20) % 10] || suffix[v] || suffix[0]);
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function dist2(ax, ay, bx, by) {
  const dx = ax - bx; const dy = ay - by;
  return dx * dx + dy * dy;
}
