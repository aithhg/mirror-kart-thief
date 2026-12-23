// Race orchestration: grid, countdown, laps, the mirror curse, ghost
// recording/replay, hazards, items, positions and the finish.

import { LAPS_PER_RACE, COUNTDOWN_SECONDS, RACERS_PER_RACE, clamp, dist2 } from './config.js';
import { buildTrack, pointAt } from './tracks.js';
import { KARTS } from './karts.js';
import { placeHazards, placeItemBoxes } from './hazards.js';
import { makeKartState, placeOnGrid, stepKart, collideKarts, spinKart } from './physics.js';
import { driveKart, rubberBandScale, aiTopSpeedScale } from './ai.js';
import { GhostRecorder, GhostReplay } from './ghost.js';
import { collectItemBoxes, updateDroppedSlicks, useItem, itemLabel } from './items.js';
import { mirrorSteer } from './input.js';
import { makeRng } from './rng.js';

export class Race {
  constructor({ circuit, kartIndex, difficulty, sound, collection, seed = 1 }) {
    this.circuit = circuit;
    this.circuitIndex = circuit.index;
    this.kartIndex = kartIndex;
    this.difficulty = difficulty;
    this.sound = sound;
    this.collection = collection;
    this.rng = makeRng(`race-${seed}-${circuit.index}-${kartIndex}`);
    this.track = buildTrack(circuit);
    this.laps = LAPS_PER_RACE;
    this.phase = 'countdown';
    this.countdown = COUNTDOWN_SECONDS;
    this.countdownBeep = 4;
    this.raceTime = 0;
    this.mirrored = false;
    this.inkMirrorTimer = 0;
    this.stealCount = 0;
    this.stealBackCount = 0;
    this.ghostBumps = 0;
    this.banner = null;
    this.particles = [];
    this.droppedSlicks = [];
    this.hazards = placeHazards(this.track);
    this.itemBoxes = placeItemBoxes(this.track);
    this.finalPosition = 0;
    this.medalTier = 0;
    this.featsEarned = [];
    this.mirroredLapClean = true;
    this.tokenHeldThroughMirror = false;
    this.boostPadChain = 0;
    this.leadAtLapOne = false;
    this.mercyTimer = 0;

    // Player plus seven rivals drawn from the other 35 karts.
    const rivalDefs = this.rng.shuffle(KARTS.filter((k) => k.index !== kartIndex))
      .slice(0, RACERS_PER_RACE - 1);
    this.player = makeKartState(KARTS[kartIndex], true);
    this.karts = [this.player, ...rivalDefs.map((def) => makeKartState(def, false))];
    this.karts.forEach((kart, i) => {
      kart.aiSkill = this.rng.range(0.55, 1);
      kart.aiOffset = this.rng.range(-0.45, 0.45) * this.track.halfWidth;
    });
    // Grid order: rivals shuffled, player starts 5th so comebacks happen.
    const gridOrder = this.karts.slice(1);
    gridOrder.splice(4, 0, this.player);
    gridOrder.forEach((kart, slot) => placeOnGrid(kart, this.track, slot));

    this.recorder = new GhostRecorder();
    this.ghost = null;
    this.ghostSamplesByLap = [];
    this.playerLapStartProgress = 0;
    this.prevGhostProgress = null;
    this.prevPlayerProgress = null;
  }

  showBanner(title, subtitle, color, duration = 2.4) {
    this.banner = { title, subtitle, color, timer: duration, duration };
  }

  standings() {
    return this.karts.slice().sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
  }

  positionOf(kart) {
    return this.standings().indexOf(kart) + 1;
  }

  // The curse lands: steering flips until the player steals it back.
  stealSteering(reason) {
    if (this.mirrored) return;
    this.mirrored = true;
    this.stealCount++;
    this.mirroredLapClean = true;
    this.tokenHeldThroughMirror = this.player.item === 'token';
    this.showBanner('STEERING STOLEN', 'MIRRORED \u00b7 LEFT = RIGHT \u00b7 RIGHT = LEFT', '#ff2fb3', 2.6);
    this.sound.stealSting();
    this.burst(this.player.x, this.player.y, '#ff2fb3', 42);
    if (this.collection) {
      this.collection.steals++;
      this.earnFeat(0);
    }
  }

  // Token, ghost bump or ghost overtake: hands returned.
  stealBack(kart, how) {
    if (!kart.isPlayer || !this.mirrored) return false;
    this.mirrored = false;
    this.stealBackCount++;
    if (this.ghost) this.ghost.stolen = true;
    const howText = how === 'token' ? 'TOKEN SPENT \u00b7 HANDS RETURNED'
      : how === 'bump' ? 'GHOST BUMPED \u00b7 HANDS RETURNED'
        : 'GHOST OVERTAKEN \u00b7 HANDS RETURNED';
    this.showBanner('STEERING BACK!', howText, '#39ff9c', 2.0);
    this.sound.stealBack();
    this.burst(this.player.x, this.player.y, '#39ff9c', 36);
    if (this.collection) {
      this.collection.stealBacks++;
      this.earnFeat(how === 'token' ? 2 : how === 'bump' ? 3 : 4);
    }
    return true;
  }

  earnFeat(index) {
    if (this.collection && !this.collection.feats[index]) {
      this.collection.feats[index] = true;
      this.featsEarned.push(index);
    }
  }

  onPlayerItem(kind) {
    this.sound.pickup();
    this.burst(this.player.x, this.player.y, '#22d3ee', 16);
    if (kind === 'token' && this.mirrored) {
      this.showBanner('STEERING TOKEN!', 'PRESS SPACE TO STEAL YOUR HANDS BACK', '#39ff9c', 1.6);
    }
  }

  onKartSpun(kart, cause) {
    if (kart.isPlayer) {
      this.sound.spin();
      this.showBanner('SPUN OUT!', cause === 'oil' ? 'OIL SLICK \u00b7 EXACTLY ONE SPIN' : 'INK SLICK GOT YOU', '#c084fc', 1.3);
    }
  }

  onShieldBlock(kart) {
    if (kart.isPlayer) {
      this.earnFeat(15);
      this.showBanner('SHIELD BLOCK!', 'THE SLICK NEVER TOUCHED YOU', '#22d3ee', 1.2);
    }
  }

  burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const v = this.rng.range(40, 260);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: this.rng.range(0.35, 0.9), maxLife: 0.9,
        size: this.rng.range(2.5, 6), color,
      });
    }
  }

  update(dt, rawInput) {
    if (this.banner) {
      this.banner.timer -= dt;
      if (this.banner.timer <= 0) this.banner = null;
    }
    this.updateParticles(dt);

    if (this.phase === 'countdown') {
      this.countdown -= dt;
      const beep = Math.ceil(this.countdown);
      if (beep !== this.countdownBeep && beep >= 0) {
        this.countdownBeep = beep;
        this.sound.countdown(beep === 0);
      }
      if (this.countdown <= 0) {
        this.phase = 'racing';
        this.recorder.beginLap();
        this.showBanner('GO!', 'LAP 1 \u00b7 YOUR STEERING IS YOURS \u00b7 FOR NOW', '#39ff9c', 1.4);
      }
      return;
    }
    if (this.phase !== 'racing') return;

    this.raceTime += dt;
    if (this.inkMirrorTimer > 0) this.inkMirrorTimer -= dt;
    const effectivelyMirrored = this.mirrored || this.inkMirrorTimer > 0;

    // Player: raw keys pass through the curse before physics sees them.
    if (!this.player.finished) {
      const applied = {
        steer: mirrorSteer(rawInput.steer, effectivelyMirrored),
        throttle: rawInput.throttle,
        brake: rawInput.brake,
        drift: rawInput.drift,
      };
      stepKart(this.player, applied, dt, this.track);
      if (rawInput.item) this.playerUseItem();
      if (this.mirrored && !this.player.onRoad) this.mirroredLapClean = false;
      if (this.mirrored && this.player.item === 'token') this.tokenHeldThroughMirror = true;
    } else {
      // Victory lap autopilot so the world keeps moving behind results.
      const keys = driveKart(this.player, this.track, { skill: 0.8, speedScale: 0.7 });
      stepKart(this.player, keys, dt, this.track, { topSpeedScale: 0.7 });
    }

    // Rivals.
    for (const kart of this.karts) {
      if (kart.isPlayer) continue;
      const wobble = Math.sin(this.raceTime * 0.35 + kart.def.number * 2.1) * 18;
      const keys = driveKart(kart, this.track, {
        skill: this.difficulty.aiSkill * kart.aiSkill + 0.25,
        targetLateral: kart.aiOffset + wobble,
        speedScale: 1,
      });
      const scale = aiTopSpeedScale(this.difficulty, kart)
        * rubberBandScale(kart, this.player.totalProgress, this.difficulty);
      stepKart(kart, keys, dt, this.track, { topSpeedScale: scale });
      this.maybeAiUseItem(kart, dt);
    }

    // Contact between every pair of karts.
    for (let i = 0; i < this.karts.length; i++) {
      for (let j = i + 1; j < this.karts.length; j++) {
        if (collideKarts(this.karts[i], this.karts[j])) {
          if (this.karts[i].isPlayer || this.karts[j].isPlayer) this.sound.bump();
        }
      }
    }

    this.rescueLostKarts(dt);
    this.updateGhost(dt);
    this.updateHazards(dt);
    collectItemBoxes(this, dt);
    updateDroppedSlicks(this, dt);
    this.updateMercyToken(dt);
    this.checkLapCrossings();
  }

  playerUseItem() {
    if (!this.player.item || this.player.itemCooldown > 0) return;
    const kind = this.player.item;
    const event = useItem(this.player, this);
    if (event === 'boost' || event === 'star') this.sound.boost();
    if (event === 'star' && this.mirrored) this.earnFeat(16);
    if (event === 'token-banked') {
      this.player.boostTimer = Math.max(this.player.boostTimer, 1.0);
      this.showBanner('TOKEN BANKED', 'NO CURSE TO BREAK \u00b7 BOOST INSTEAD', '#39ff9c', 1.2);
    }
    if (kind && event) this.burst(this.player.x, this.player.y, '#facc15', 14);
  }

  maybeAiUseItem(kart, dt) {
    if (!kart.item || kart.finished) return;
    if (this.rng.next() < dt * this.difficulty.aiItemRate) {
      useItem(kart, this);
    }
  }

  // A kart flung far into the infield is set back on the racing line after
  // a couple of seconds, so one bad bounce never ends a race.
  rescueLostKarts(dt) {
    for (const kart of this.karts) {
      if (kart.finished) continue;
      if (Math.abs(kart.lateral) > this.track.halfWidth * 1.9) {
        kart.offTrackTimer = (kart.offTrackTimer || 0) + dt;
      } else {
        kart.offTrackTimer = 0;
      }
      if (kart.offTrackTimer > 2.5) {
        kart.offTrackTimer = 0;
        const spot = pointAt(this.track, kart.fraction, 0);
        kart.x = spot.x;
        kart.y = spot.y;
        kart.angle = spot.angle;
        kart.vx = Math.cos(spot.angle) * 140;
        kart.vy = Math.sin(spot.angle) * 140;
        kart.spinTimer = 0;
        this.burst(kart.x, kart.y, '#67e8f9', 22);
        if (kart.isPlayer) {
          this.showBanner('BACK ON TRACK', 'THE GHOST SHOWS MERCY, ONCE', '#67e8f9', 1.3);
        }
      }
    }
  }

  updateGhost(dt) {
    this.recorder.record(this.player, dt);
    if (!this.ghost || !this.ghost.active) return;
    const prevGhost = this.ghost.progress;
    const prevPlayer = this.player.totalProgress;
    this.ghost.update(dt);
    if (!this.mirrored || this.player.finished) return;
    // Bump: physical contact with your own previous lap.
    if (this.ghost.touches(this.player)) {
      this.ghostBumps++;
      this.stealBack(this.player, 'bump');
      return;
    }
    // Overtake: your progress crosses the ghost's progress this frame.
    const ghostDelta = this.ghost.progress - prevGhost;
    const playerDelta = this.player.totalProgress - prevPlayer;
    if (prevPlayer < prevGhost + 0.002 && this.player.totalProgress >= this.ghost.progress
      && playerDelta > 0 && ghostDelta >= 0) {
      this.stealBack(this.player, 'pass');
    }
  }

  updateHazards(dt) {
    for (const hz of this.hazards) {
      if (hz.cooldown > 0) hz.cooldown -= dt;
      for (const kart of this.karts) {
        if (kart.finished || kart.airTimer > 0) continue;
        const reach = hz.radius + 18;
        if (dist2(kart.x, kart.y, hz.x, hz.y) > reach * reach) continue;
        this.applyHazard(hz, kart);
      }
    }
  }

  applyHazard(hz, kart) {
    switch (hz.kind) {
      case 'boostpad':
        if (kart.boostTimer < 0.4) {
          kart.boostTimer = 1.1;
          if (kart.isPlayer) {
            this.sound.boost();
            this.boostPadChain++;
            if (this.boostPadChain >= 3) this.earnFeat(7);
          }
        }
        break;
      case 'oil':
        if (hz.cooldown <= 0 && spinKart(kart, kart.isPlayer ? 1 : -1)) {
          hz.cooldown = 2.5;
          this.onKartSpun(kart, 'oil');
        }
        break;
      case 'cone':
        kart.slowTimer = Math.max(kart.slowTimer, 0.55);
        break;
      case 'ink':
        if (kart.isPlayer && this.inkMirrorTimer <= 0 && !this.mirrored) {
          this.inkMirrorTimer = 3;
          this.earnFeat(6);
          this.showBanner('INK PUDDLE!', 'STEERING MIRRORED FOR 3 SECONDS', '#ff2fb3', 1.5);
          this.sound.stealSting();
        } else if (!kart.isPlayer) {
          kart.slowTimer = Math.max(kart.slowTimer, 0.8);
        }
        break;
      case 'barrier': {
        const dx = kart.x - hz.x;
        const dy = kart.y - hz.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        kart.x = hz.x + (dx / d) * (hz.radius + 22);
        kart.y = hz.y + (dy / d) * (hz.radius + 22);
        // Slide along the barrier instead of sticking to it: kill only the
        // velocity component pointing into it, keep the tangential part.
        const nx = dx / d;
        const ny = dy / d;
        const into = kart.vx * nx + kart.vy * ny;
        if (into < 0) {
          kart.vx -= into * nx * 1.4;
          kart.vy -= into * ny * 1.4;
        }
        kart.vx *= 0.72; kart.vy *= 0.72;
        if (kart.isPlayer) this.sound.bump();
        break;
      }
      case 'ramp':
        if (kart.speed > 200) kart.airTimer = Math.max(kart.airTimer, 0.65);
        break;
      case 'magnet':
        if (kart.isPlayer && this.ghost && this.ghost.active && this.mirrored) {
          this.ghost.clock = Math.max(0, this.ghost.clock - 0.8);
          this.showBanner('GHOST MAGNET', 'YOUR GHOST IS PULLED CLOSER', '#67e8f9', 1.2);
        }
        break;
      case 'tokenwell':
        if (kart.isPlayer && !kart.item) {
          kart.item = 'token';
          this.onPlayerItem('token');
        }
        break;
      default:
        break;
    }
  }

  // Mercy rule: mirrored too long without a token and one spawns ahead.
  updateMercyToken(dt) {
    if (!this.mirrored || this.player.item === 'token' || this.player.finished) {
      this.mercyTimer = 0;
      return;
    }
    this.mercyTimer += dt;
    if (this.mercyTimer > this.difficulty.tokenMercySeconds) {
      this.mercyTimer = 0;
      const spot = pointAt(this.track, this.player.fraction + 0.03, 0);
      this.hazards.push({
        def: { color: '#39ff9c', name: 'Mercy Token' }, kind: 'tokenwell',
        x: spot.x, y: spot.y, angle: spot.angle, fraction: this.player.fraction + 0.03,
        lateral: 0, radius: 30, cooldown: 0, id: 900 + this.stealCount,
      });
      this.showBanner('A TOKEN APPEARS AHEAD', 'THE TRACK SHOWS MERCY', '#39ff9c', 1.4);
    }
  }

  checkLapCrossings() {
    for (const kart of this.karts) {
      const lapNow = Math.floor(kart.totalProgress) + 1;
      if (lapNow > kart.lap) {
        kart.lap = lapNow;
        if (kart.isPlayer) this.onPlayerLap(lapNow);
        if (lapNow > this.laps && !kart.finished) {
          kart.finished = true;
          kart.finishTime = this.raceTime;
          if (kart.isPlayer) this.finishRace();
        }
      }
    }
  }

  onPlayerLap(lapNow) {
    // Close out the lap just driven; it becomes next lap's ghost.
    const samples = this.recorder.finishLap();
    this.ghostSamplesByLap.push(samples);
    if (lapNow === 2) {
      this.leadAtLapOne = this.positionOf(this.player) === 1;
      if (this.leadAtLapOne) this.earnFeat(9);
    }
    if (lapNow <= this.laps) {
      this.ghost = new GhostReplay(samples);
      this.recorder.beginLap();
      this.sound.lap();
      if (this.mirrored && this.mirroredLapClean) this.earnFeat(5);
      if (this.mirrored && this.tokenHeldThroughMirror) this.earnFeat(14);
      this.boostPadChain = 0;
      // The theft: every new lap, the ghost takes your steering.
      this.stealSteering('lap');
      this.showBanner(
        lapNow === this.laps ? 'FINAL LAP!' : `LAP ${lapNow}!`,
        'STEERING STOLEN \u00b7 MIRRORED \u00b7 LEFT = RIGHT',
        '#ff2fb3', 2.6,
      );
    }
  }

  finishRace() {
    this.phase = 'finished';
    this.finalPosition = this.positionOf(this.player);
    // Rivals still running keep their order behind finished karts.
    this.sound.fanfare();
    this.burst(this.player.x, this.player.y, '#fbbf24', 70);
    if (this.collection) {
      this.collection.racesRun++;
      if (this.finalPosition === 1) {
        this.collection.wins++;
        if (this.stealCount > 0) this.earnFeat(1);
        if (this.difficulty.id === 'mirror') this.earnFeat(13);
        if (this.circuitIndex === 23) this.earnFeat(17);
      }
      const tier = this.finalPosition === 1 ? 3 : this.finalPosition === 2 ? 2 : this.finalPosition === 3 ? 1 : 0;
      this.medalTier = tier;
      const slot = this.circuitIndex * 36 + this.kartIndex;
      if (tier > this.collection.medals[slot]) this.collection.medals[slot] = tier;
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92; p.vy *= 0.92;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  // Screenshot scenes and tests drive the race without a countdown.
  skipCountdown() {
    this.phase = 'racing';
    this.countdown = 0;
    this.recorder.beginLap();
  }

  itemName() {
    return this.player.item ? itemLabel(this.player.item) : '';
  }

  speedRatio() {
    return clamp(this.player.speed / 500, -0.3, 1.4);
  }
}
