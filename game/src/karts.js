// The 36 selectable karts. Each has its own paint, driver name and a real
// stat spread (top speed / acceleration / grip / drift) that the physics
// reads, so the choice changes how the mirror curse feels lap after lap.

import { makeRng } from './rng.js';

const KART_NAMES = [
  'Cyan Comet', 'Magenta Menace', 'Volt Viper', 'Ghost Runner', 'Neon Nomad',
  'Mirror Moth', 'Static Cat', 'Bubble Baron', 'Cinder Fox', 'Lantern Bat',
  'Phantom Pig', 'Copper Crab', 'Midnight Mole', 'Paper Plane', 'Iron Otter',
  'Velvet Vole', 'Thunder Toad', 'Silent Seal', 'Crooked Crow', 'Golden Guppy',
  'Frozen Ferret', 'Scarlet Snail', 'Hidden Hedgehog', 'Last Lemon', 'Rain Raccoon',
  'Glare Gecko', 'Ink Imp', 'Boost Badger', 'Drift Dragon', 'Apex Ape',
  'Slick Sparrow', 'Token Turtle', 'Shield Shrimp', 'Star Stoat', 'Lap Lynx',
  'Crown Coyote',
];

const DRIVERS = [
  'VEX', 'MIRA', 'OTTO', 'NOVA', 'KIP', 'ZOLA', 'REX', 'IVY', 'HUGO', 'LUNA',
  'PIKE', 'SABLE', 'ORIN', 'TESS', 'Bram'.toUpperCase(), 'WREN', 'SOL', 'MOSS',
  'JUNO', 'FABLE', 'RUNE', 'OPAL', 'DEX', 'CLOVER', 'ASH', 'BIBI', 'COLE',
  'DARA', 'ELM', 'FROST', 'GALE', 'HOLLIS', 'INDIGO', 'JULES', 'KODA', 'LYRA',
];

export const KARTS = KART_NAMES.map((name, i) => {
  const rng = makeRng(`kart-${i}-${name}`);
  const hue = Math.round((i * 137.5) % 360);
  // Stats trade off against each other around a common budget.
  const speedBias = rng.range(-1, 1);
  const gripBias = rng.range(-1, 1);
  return {
    index: i,
    name,
    driver: DRIVERS[i],
    number: i + 1,
    hue,
    body: `hsl(${hue} 92% 58%)`,
    trim: `hsl(${(hue + 160) % 360} 95% 62%)`,
    dark: `hsl(${hue} 70% 26%)`,
    stats: {
      topSpeed: 1 + speedBias * 0.07,
      accel: 1 - speedBias * 0.10 + rng.range(-0.04, 0.04),
      grip: 1 + gripBias * 0.16,
      drift: 1 - gripBias * 0.12 + rng.range(-0.05, 0.05),
      weight: 1 + rng.range(-0.15, 0.15),
    },
  };
});

export function kartStatBars(kart) {
  const s = kart.stats;
  const norm = (v, lo, hi) => Math.max(0.08, Math.min(1, (v - lo) / (hi - lo)));
  return [
    ['SPEED', norm(s.topSpeed, 0.9, 1.1)],
    ['ACCEL', norm(s.accel, 0.82, 1.18)],
    ['GRIP', norm(s.grip, 0.8, 1.2)],
    ['DRIFT', norm(s.drift, 0.8, 1.2)],
  ];
}
