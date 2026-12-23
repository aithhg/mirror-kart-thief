// The ghost: your previous lap, recorded and replayed beside you. It is the
// thief who holds your steering — bump it or overtake it while mirrored and
// you steal your hands back.

import { dist2 } from './config.js';

export class GhostRecorder {
  constructor(sampleEvery = 0.08) {
    this.sampleEvery = sampleEvery;
    this.samples = [];
    this.clock = 0;
    this.sinceSample = 0;
    this.recording = false;
  }

  beginLap() {
    this.samples = [];
    this.clock = 0;
    this.sinceSample = 0;
    this.recording = true;
  }

  record(kart, dt) {
    if (!this.recording) return;
    this.clock += dt;
    this.sinceSample += dt;
    if (this.sinceSample >= this.sampleEvery) {
      this.sinceSample = 0;
      this.samples.push({
        t: this.clock, x: kart.x, y: kart.y, angle: kart.angle,
        fraction: kart.fraction, progress: kart.totalProgress,
      });
    }
  }

  finishLap() {
    this.recording = false;
    return this.samples.slice();
  }
}

export class GhostReplay {
  constructor(samples) {
    this.samples = samples || [];
    this.clock = 0;
    this.active = this.samples.length > 4;
    this.x = this.active ? this.samples[0].x : 0;
    this.y = this.active ? this.samples[0].y : 0;
    this.angle = this.active ? this.samples[0].angle : 0;
    this.fraction = this.active ? this.samples[0].fraction : 0;
    this.progress = this.active ? this.samples[0].progress : 0;
    this.stolen = false; // true once the player has taken steering back
    this.fade = 1;
  }

  get duration() {
    return this.samples.length ? this.samples[this.samples.length - 1].t : 0;
  }

  update(dt) {
    if (!this.active) return;
    this.clock += dt;
    if (this.stolen) this.fade = Math.max(0.25, this.fade - dt * 0.8);
    const s = this.samples;
    if (this.clock >= this.duration) {
      const last = s[s.length - 1];
      this.x = last.x; this.y = last.y; this.angle = last.angle;
      this.fraction = last.fraction; this.progress = last.progress;
      return;
    }
    let lo = 0;
    let hi = s.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (s[mid].t < this.clock) lo = mid + 1; else hi = mid;
    }
    const b = s[lo];
    const a = s[Math.max(0, lo - 1)];
    const span = Math.max(0.0001, b.t - a.t);
    const t = Math.min(1, Math.max(0, (this.clock - a.t) / span));
    this.x = a.x + (b.x - a.x) * t;
    this.y = a.y + (b.y - a.y) * t;
    this.angle = a.angle + (b.angle - a.angle) * t;
    this.fraction = a.fraction + (b.fraction - a.fraction) * t;
    this.progress = a.progress + (b.progress - a.progress) * t;
  }

  touches(kart, radius = 46) {
    return this.active && dist2(this.x, this.y, kart.x, kart.y) < radius * radius;
  }
}

// A synthetic ghost for screenshot scenes: the player's own line, offset
// sideways and a breath ahead, so the frame shows the chase honestly.
export function offsetGhostFrom(kart, track, pointAt) {
  const spot = pointAt(track, kart.fraction + 0.013, 42);
  const samples = [];
  for (let i = 0; i < 40; i++) {
    const p = pointAt(track, kart.fraction + 0.013 + i * 0.0012, 42);
    samples.push({ t: i * 0.08, x: p.x, y: p.y, angle: p.angle, fraction: kart.fraction + 0.013 + i * 0.0012, progress: kart.totalProgress + 0.013 + i * 0.0012 });
  }
  const ghost = new GhostReplay(samples);
  ghost.x = spot.x; ghost.y = spot.y; ghost.angle = spot.angle;
  ghost.fraction = kart.fraction + 0.013;
  ghost.progress = kart.totalProgress + 0.013;
  return ghost;
}
