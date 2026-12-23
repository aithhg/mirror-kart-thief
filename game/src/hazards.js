// 48 named hazards: eight families of six. A seeded subset is planted on
// every circuit — oil that spins you once, cones that scrub speed, boost
// pads that reward the brave line, ink puddles that flip your steering for
// three seconds even on a normal lap.

import { makeRng } from './rng.js';
import { pointAt } from './tracks.js';

const FAMILIES = [
  ['oil', 'Oil Slick', '#c084fc', 'Spins a kart exactly once'],
  ['cone', 'Cone Cluster', '#fb923c', 'Scrubs speed on contact'],
  ['boostpad', 'Boost Pad', '#facc15', 'Launches you down the straight'],
  ['ink', 'Ink Puddle', '#ff2fb3', 'Mirrors steering for 3 seconds'],
  ['barrier', 'Neon Barrier', '#22d3ee', 'Solid: bounce off it'],
  ['magnet', 'Ghost Magnet', '#67e8f9', 'Pulls the ghost toward you'],
  ['ramp', 'Hop Ramp', '#39ff9c', 'Air time over the mess'],
  ['tokenwell', 'Token Well', '#fbbf24', 'Guaranteed steering token'],
];

const EPITHETS = ['Alpha', 'Bravo', 'Cinder', 'Delta', 'Echo', 'Fable'];

export const HAZARDS = FAMILIES.flatMap(([kind, label, color, blurb], f) =>
  EPITHETS.map((epithet, e) => ({
    index: f * 6 + e,
    kind,
    name: `${label} ${epithet}`,
    color,
    blurb,
    radius: kind === 'barrier' ? 30 : kind === 'boostpad' ? 34 : 26,
  })));

export function hazardKinds() {
  return FAMILIES.map(([kind, label, color, blurb]) => ({ kind, label, color, blurb }));
}

// Plant this circuit's hazards: a fair spread around the lap, never on the
// start grid, seeded so the same circuit always bites in the same places.
export function placeHazards(track, count = 14) {
  const rng = makeRng(`${track.circuit.seed}-hazards`);
  const placed = [];
  for (let i = 0; i < count; i++) {
    const def = HAZARDS[rng.int(0, HAZARDS.length - 1)];
    const fraction = 0.06 + (i / count) * 0.9 + rng.range(-0.015, 0.015);
    const lateral = rng.range(-0.55, 0.55) * track.halfWidth;
    const spot = pointAt(track, fraction, lateral);
    placed.push({
      def, kind: def.kind, x: spot.x, y: spot.y, angle: spot.angle,
      fraction, lateral, radius: def.radius, cooldown: 0, id: i,
    });
  }
  return placed;
}

// Item boxes float in rows across the road; driving through one rolls an item.
export function placeItemBoxes(track, rows = 6) {
  const boxes = [];
  for (let r = 0; r < rows; r++) {
    const fraction = 0.1 + (r / rows) * 0.88;
    for (const lateral of [-0.45, 0, 0.45]) {
      const spot = pointAt(track, fraction, lateral * track.halfWidth);
      boxes.push({
        x: spot.x, y: spot.y, fraction, lateral: lateral * track.halfWidth,
        radius: 24, respawn: 0, spin: (r * 3 + lateral) * 1.7,
      });
    }
  }
  return boxes;
}
