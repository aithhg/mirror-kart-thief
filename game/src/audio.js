// Synthesized sound: engine hum that tracks speed, item chimes, the mirror
// curse sting (a descending glissando that sounds like hands swapping), and
// a little victory arpeggio. No audio files, everything is WebAudio.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  startEngine() {
    this.ensure();
    if (!this.ctx || this.engineOsc) return;
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 70;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 640;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(filter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
  }

  setEngine(speedRatio, drifting) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const freq = 65 + Math.abs(speedRatio) * 210 + (drifting ? 26 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.045, t, 0.1);
  }

  stopEngine() {
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  tone(freq, seconds, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
    this.ensure();
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  pickup() { this.tone(880, 0.12, 'triangle', 0.18); this.tone(1320, 0.16, 'triangle', 0.14, null, 0.07); }
  boost() { this.tone(300, 0.4, 'sawtooth', 0.1, 980); }
  bump() { this.tone(120, 0.14, 'square', 0.12, 60); }
  spin() { this.tone(720, 0.5, 'triangle', 0.14, 140); }
  countdown(final) { this.tone(final ? 1046 : 523, final ? 0.45 : 0.18, 'square', 0.14); }
  lap() { this.tone(784, 0.14, 'triangle', 0.16); this.tone(1046, 0.2, 'triangle', 0.16, null, 0.1); }

  // The curse: two notes crossing over each other, left ear to right ear.
  stealSting() {
    this.tone(1180, 0.55, 'sawtooth', 0.12, 340);
    this.tone(340, 0.55, 'sawtooth', 0.1, 1180, 0.08);
    this.tone(196, 0.7, 'square', 0.1, 98, 0.05);
  }

  stealBack() {
    this.tone(523, 0.14, 'triangle', 0.18);
    this.tone(784, 0.14, 'triangle', 0.18, null, 0.09);
    this.tone(1046, 0.3, 'triangle', 0.2, null, 0.18);
  }

  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.18, null, i * 0.14));
  }

  click() { this.tone(660, 0.06, 'triangle', 0.1); }
}
