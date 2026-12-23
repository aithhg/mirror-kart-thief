// The codex: 864 medal slots (24 circuits x 36 karts), 18 feats, and the
// player's collection state. Winning a race lights the slot for that exact
// circuit-and-kart pairing; the medal wall draws all 864 slots for real.

import { CIRCUITS } from './tracks.js';
import { KARTS } from './karts.js';
import { HAZARDS } from './hazards.js';
import { CUPS, DIFFICULTIES } from './config.js';

export const FEATS = [
  ['First Theft', 'Finish a lap and have your steering stolen'],
  ['Ghost Hands', 'Win a race that included a mirrored lap'],
  ['Token Thief', 'Steal your steering back with a token'],
  ['Ghost Bump', 'Steal it back by bumping your ghost'],
  ['Ghost Pass', 'Steal it back by overtaking your ghost'],
  ['Clean Mirror', 'Complete a mirrored lap without leaving the road'],
  ['Ink Drinker', 'Hit an ink puddle and still finish the lap'],
  ['Pad Hopper', 'Chain three boost pads in one lap'],
  ['Spin Doctor', 'Spin on oil and recover to a podium'],
  ['Grid Rocket', 'Lead at the end of lap one'],
  ['Photo Finish', 'Win by less than half a second'],
  ['Cup Collector', 'Podium on every circuit of one cup'],
  ['Kart Tourist', 'Race ten different karts'],
  ['Mirror Master', 'Win on Mirror Master difficulty'],
  ['Token Hoarder', 'Hold a token through a whole mirrored lap'],
  ['Shield Wall', 'Block a slick with the mirror shield'],
  ['Star Turn', 'Use a phantom star while mirrored'],
  ['Crown Thief', 'Win Thief\u2019s Crown in the Phantom Cup'],
].map(([name, blurb], i) => ({ index: i, name, blurb }));

export function medalSlotCount() {
  return CIRCUITS.length * KARTS.length;
}

export function freshCollection() {
  return {
    medals: new Array(medalSlotCount()).fill(0), // 0 none, 1 bronze, 2 silver, 3 gold
    feats: new Array(FEATS.length).fill(false),
    racesRun: 0,
    wins: 0,
    steals: 0,
    stealBacks: 0,
  };
}

export function medalIndex(circuitIndex, kartIndex) {
  return circuitIndex * KARTS.length + kartIndex;
}

export function awardMedal(collection, circuitIndex, kartIndex, position) {
  const tier = position === 1 ? 3 : position === 2 ? 2 : position === 3 ? 1 : 0;
  const slot = medalIndex(circuitIndex, kartIndex);
  if (tier > collection.medals[slot]) collection.medals[slot] = tier;
  return tier;
}

export function litMedalCount(collection) {
  return collection.medals.filter((m) => m > 0).length;
}

export function unlockFeat(collection, index) {
  if (collection.feats[index]) return false;
  collection.feats[index] = true;
  return true;
}

// The self-count the cover strip stands on. Every number is measured from
// the data tables above, never typed in by hand.
export function countScale() {
  const corners = CIRCUITS.reduce((sum, c) => sum + c.corners.length, 0);
  return {
    cups: CUPS.length,
    circuits: CIRCUITS.length,
    corners,
    karts: KARTS.length,
    difficulties: DIFFICULTIES.length,
    hazards: HAZARDS.length,
    feats: FEATS.length,
    medals: medalSlotCount(),
    races: CIRCUITS.length * KARTS.length * DIFFICULTIES.length,
  };
}
