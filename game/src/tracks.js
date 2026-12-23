// The 24 circuits: six cups of four. Each circuit is a closed loop generated
// from seeded harmonics, so shapes vary (kidney, figure-eight-ish lobes,
// long straights) while staying smooth enough to race at full speed.
// Every circuit names its four signature corners: 24 x 4 = 96 named corners.

import { CUPS, ROAD_HALF_WIDTH, clamp, wrapAngle } from './config.js';
import { makeRng } from './rng.js';

// name, cup index, harmonic recipe [lobes, lobeDepth, wobble, stretchX, stretchY]
const CIRCUIT_TABLE = [
  ['Neon Mile', 0, 3, 0.20, 0.10, 1.35, 0.95],
  ['Rain Arcade', 0, 4, 0.26, 0.14, 1.20, 1.00],
  ['Cyan Causeway', 0, 2, 0.16, 0.08, 1.55, 0.85],
  ['Gridlock Halo', 0, 5, 0.30, 0.16, 1.10, 1.05],
  ['Magenta Rooftops', 1, 4, 0.32, 0.18, 1.25, 1.00],
  ['Glare District', 1, 3, 0.24, 0.20, 1.40, 0.90],
  ['Bubble Tunnel', 1, 6, 0.28, 0.12, 1.15, 1.10],
  ['Pink Overpass', 1, 2, 0.22, 0.22, 1.60, 0.80],
  ['Volt Switchbacks', 2, 7, 0.30, 0.14, 1.20, 1.05],
  ['Capacitor Bend', 2, 3, 0.18, 0.10, 1.45, 0.92],
  ['Static Fields', 2, 5, 0.24, 0.20, 1.30, 1.00],
  ['Thunder Yard', 2, 4, 0.36, 0.16, 1.12, 1.12],
  ['Abyss Harbour', 3, 3, 0.28, 0.18, 1.38, 0.94],
  ['Drowned Spiral', 3, 6, 0.34, 0.10, 1.05, 1.15],
  ['Lantern Quay', 3, 2, 0.14, 0.12, 1.65, 0.82],
  ['Midnight Ferry', 3, 5, 0.26, 0.22, 1.22, 1.02],
  ['Ember Foundry', 4, 4, 0.30, 0.20, 1.28, 0.98],
  ['Cinder Loop', 4, 3, 0.22, 0.14, 1.42, 0.90],
  ['Slag Heap Sprint', 4, 7, 0.26, 0.18, 1.18, 1.08],
  ['Furnace Gate', 4, 2, 0.20, 0.16, 1.58, 0.86],
  ['Phantom Causeway', 5, 5, 0.32, 0.20, 1.24, 1.04],
  ['Mirror Maze', 5, 8, 0.30, 0.14, 1.10, 1.10],
  ['Ghostlight Oval', 5, 2, 0.10, 0.06, 1.70, 0.80],
  ['Thief\u2019s Crown', 5, 6, 0.38, 0.22, 1.16, 1.12],
];

const CORNER_FIRST = [
  'Mirror', 'Ghost', 'Neon', 'Velvet', 'Static', 'Hollow', 'Cinder', 'Lantern',
  'Phantom', 'Copper', 'Midnight', 'Bubble', 'Thunder', 'Velvet', 'Iron', 'Paper',
  'Electric', 'Silent', 'Crooked', 'Golden', 'Frozen', 'Scarlet', 'Hidden', 'Last',
];
const CORNER_SECOND = [
  'Hairpin', 'Kink', 'Sweep', 'Elbow', 'Chicane', 'Hook', 'Carousel', 'Flick',
  'Gate', 'Bend', 'Spiral', 'Corkscrew', 'Apex', 'Drift', 'Notch', 'Ribbon',
];

export const CIRCUITS = CIRCUIT_TABLE.map((row, i) => {
  const [name, cupIndex, lobes, lobeDepth, wobble, stretchX, stretchY] = row;
  const rng = makeRng(`circuit-${i}-${name}`);
  const corners = [];
  for (let c = 0; c < 4; c++) {
    corners.push({
      name: `${CORNER_FIRST[(i * 4 + c) % CORNER_FIRST.length]} ${CORNER_SECOND[rng.int(0, CORNER_SECOND.length - 1)]}`,
      at: (c + rng.range(0.35, 0.75)) / 4,
    });
  }
  return {
    index: i, name, cupIndex, cup: CUPS[cupIndex],
    lobes, lobeDepth, wobble, stretchX, stretchY,
    phase: rng.range(0, Math.PI * 2),
    phase2: rng.range(0, Math.PI * 2),
    baseRadius: 560 + (i % 4) * 40,
    corners,
    seed: `circuit-${i}-${name}`,
  };
});

export function allCornerNames() {
  return CIRCUITS.flatMap((c) => c.corners.map((corner) => `${c.name}: ${corner.name}`));
}

// Build the drivable geometry for one circuit: a dense closed centerline with
// cumulative arc length, tangents and normals at every sample.
export function buildTrack(circuit) {
  const SAMPLES = 720;
  const points = [];
  for (let i = 0; i < SAMPLES; i++) {
    const t = (i / SAMPLES) * Math.PI * 2;
    const r = circuit.baseRadius
      * (1 + circuit.lobeDepth * Math.sin(circuit.lobes * t + circuit.phase))
      * (1 + circuit.wobble * Math.sin(3 * t + circuit.phase2));
    points.push({
      x: Math.cos(t) * r * circuit.stretchX,
      y: Math.sin(t) * r * circuit.stretchY,
    });
  }
  // Light smoothing passes keep harmonic loops free of kinks a kart would snag on.
  for (let pass = 0; pass < 3; pass++) {
    const src = points.map((p) => ({ ...p }));
    for (let i = 0; i < SAMPLES; i++) {
      const a = src[(i - 1 + SAMPLES) % SAMPLES];
      const b = src[i];
      const c = src[(i + 1) % SAMPLES];
      points[i].x = (a.x + b.x * 2 + c.x) / 4;
      points[i].y = (a.y + b.y * 2 + c.y) / 4;
    }
  }
  let length = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const p = points[i];
    const q = points[(i + 1) % SAMPLES];
    p.segLen = Math.hypot(q.x - p.x, q.y - p.y);
    p.arc = length;
    length += p.segLen;
    p.angle = Math.atan2(q.y - p.y, q.x - p.x);
    p.nx = -Math.sin(p.angle);
    p.ny = Math.cos(p.angle);
  }
  const bounds = { minX: 1e9, minY: 1e9, maxX: -1e9, maxY: -1e9 };
  for (const p of points) {
    bounds.minX = Math.min(bounds.minX, p.x); bounds.maxX = Math.max(bounds.maxX, p.x);
    bounds.minY = Math.min(bounds.minY, p.y); bounds.maxY = Math.max(bounds.maxY, p.y);
  }
  return {
    circuit, points, length, bounds,
    halfWidth: ROAD_HALF_WIDTH,
    startIndex: 0,
  };
}

// Point (and heading) at a fractional lap position, offset sideways by lateral.
export function pointAt(track, fraction, lateral = 0) {
  const n = track.points.length;
  const wrapped = ((fraction % 1) + 1) % 1;
  const f = wrapped * n;
  const i = Math.floor(f) % n;
  const j = (i + 1) % n;
  const t = f - Math.floor(f);
  const a = track.points[i];
  const b = track.points[j];
  return {
    x: a.x + (b.x - a.x) * t + a.nx * lateral,
    y: a.y + (b.y - a.y) * t + a.ny * lateral,
    angle: a.angle + wrapAngle(b.angle - a.angle) * t,
    index: i,
  };
}

// Nearest centerline sample near a hint index (karts move continuously, so a
// local window search is both fast and immune to jumping across the infield).
export function nearestOnTrack(track, x, y, hintIndex = 0, window = 90) {
  const n = track.points.length;
  let best = hintIndex;
  let bestD = Infinity;
  for (let k = -window; k <= window; k++) {
    const i = (((hintIndex + k) % n) + n) % n;
    const p = track.points[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  const p = track.points[best];
  const lateral = (x - p.x) * p.nx + (y - p.y) * p.ny;
  return {
    index: best,
    fraction: best / n,
    distance: Math.sqrt(bestD),
    lateral,
    onRoad: Math.abs(lateral) <= track.halfWidth,
    angle: p.angle,
  };
}

export function globalNearest(track, x, y) {
  return nearestOnTrack(track, x, y, 0, Math.floor(track.points.length / 2));
}

// Signed shortest arc difference between two lap fractions, in fractions.
export function fractionDelta(from, to) {
  let d = to - from;
  if (d > 0.5) d -= 1;
  if (d < -0.5) d += 1;
  return d;
}

export function curvatureAhead(track, fraction, lookAhead = 0.02) {
  const a = pointAt(track, fraction).angle;
  const b = pointAt(track, fraction + lookAhead).angle;
  return clamp(Math.abs(wrapAngle(b - a)), 0, 1.2);
}
