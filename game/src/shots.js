// Screenshot scenes (?shot=cover|stolen|ghost|medals&seed=1). Each scene is
// a real state of the real game — grid, curse banner, ghost chase, medal
// wall — arranged so the mechanism reads at thumbnail size.

import { pointAt } from './tracks.js';
import { offsetGhostFrom } from './ghost.js';
import { awardMedal } from './codex.js';
import { makeRng } from './rng.js';

export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  return { name: shot, seed: Number(params.get('seed') || 1) };
}

// Scatter the pack around a fraction of the lap, racing formation.
function stagePack(race, fraction, playerLap, playerProgress) {
  race.skipCountdown();
  race.raceTime = 74.6;
  race.karts.forEach((kart, i) => {
    const back = i === 0 ? 0 : 0.006 + i * 0.0085;
    const lateral = [-18, -52, 48, -34, 38, -58, 56, 6][i];
    const spot = pointAt(race.track, fraction - back, lateral);
    kart.x = spot.x; kart.y = spot.y; kart.angle = spot.angle;
    kart.vx = Math.cos(spot.angle) * 380;
    kart.vy = Math.sin(spot.angle) * 380;
    kart.speed = 380;
    kart.fraction = fraction - back;
    kart.lastFraction = kart.fraction;
    kart.trackIndex = spot.index;
    kart.lap = playerLap;
    kart.totalProgress = playerProgress - back;
    kart.onRoad = true;
  });
  race.player.item = 'token';
}

export function stageShot(game, shot) {
  const race = game.race;
  if (shot.name === 'cover') {
    // Title over the starting grid: karts staged, ghost waiting beside you.
    game.screen = 'title';
    race.phase = 'countdown';
    race.countdown = 3;
    // Whole circuit behind the title: loop, grid and ghost all in frame.
    const b = race.track.bounds;
    game.camera.x = (b.minX + b.maxX) / 2;
    game.camera.y = (b.minY + b.maxY) / 2;
    game.camera.zoom = 0.54;
    race.ghost = offsetGhostFrom(race.player, race.track, pointAt);
    const rng = makeRng('cover-medals');
    for (let i = 0; i < 864; i++) {
      if (rng.next() < 0.21) game.collection.medals[i] = rng.int(1, 3);
    }
    game.collection.racesRun = 31;
    game.collection.wins = 12;
    return;
  }
  if (shot.name === 'stolen') {
    game.screen = 'race';
    stagePack(race, 0.70, 2, 1.70);
    race.ghost = offsetGhostFrom(race.player, race.track, pointAt);
    race.mirrored = true;
    race.stealCount = 1;
    race.showBanner('STEERING STOLEN', 'MIRRORED \u00b7 LEFT = RIGHT \u00b7 RIGHT = LEFT', '#ff2fb3', 99);
    game.snapToPlayer(0.94);
    return;
  }
  if (shot.name === 'ghost') {
    game.screen = 'race';
    stagePack(race, 0.88, 2, 1.88);
    race.ghost = offsetGhostFrom(race.player, race.track, pointAt);
    race.mirrored = true;
    race.stealCount = 1;
    race.player.boostTimer = 1.2;
    race.showBanner('CHASE YOUR GHOST!', 'BUMP IT OR PASS IT TO STEAL STEERING BACK', '#67e8f9', 99);
    game.snapToPlayer(0.94);
    return;
  }
  if (shot.name === 'medals') {
    // A lived-in medal wall behind a first-place finish.
    const rng = makeRng('medal-wall-demo');
    for (let i = 0; i < 864; i++) {
      if (rng.next() < 0.34) {
        game.collection.medals[i] = rng.int(1, 3);
      }
    }
    game.collection.feats = game.collection.feats.map((_, i) => i % 3 !== 2);
    game.collection.racesRun = 47;
    game.collection.wins = 19;
    awardMedal(game.collection, race.circuitIndex, race.kartIndex, 1);
    stagePack(race, 0.012, 3, 3.012);
    race.player.finished = true;
    race.player.finishTime = 168.4;
    race.phase = 'finished';
    race.finalPosition = 1;
    race.medalTier = 3;
    race.stealCount = 2;
    race.stealBackCount = 2;
    race.ghostBumps = 1;
    race.ghost = offsetGhostFrom(race.player, race.track, pointAt);
    game.screen = 'codex';
    game.snapToPlayer(0.8);
  }
}
