// Mirror Kart Thief — entry point. Owns the screen state machine, the fixed
// timestep loop, button routing and collection persistence. The race, the
// rendering and the menus each live in their own module.

import { VIEW_W, VIEW_H, DIFFICULTIES } from './config.js';
import { CIRCUITS } from './tracks.js';
import { freshCollection } from './codex.js';
import { Race } from './race.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { makeCamera, followCamera, snapCamera, drawWorld } from './render.js';
import { drawRaceHud } from './hud.js';
import { drawTitle, drawSelect, drawCodex, drawResults, drawPause } from './menus.js';
import { shotFromUrl, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const STORAGE_KEY = 'mirror-kart-thief-collection-v1';

function loadCollection() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return freshCollection();
    const parsed = JSON.parse(raw);
    const fresh = freshCollection();
    if (Array.isArray(parsed.medals) && parsed.medals.length === fresh.medals.length) {
      fresh.medals = parsed.medals;
    }
    if (Array.isArray(parsed.feats)) fresh.feats = parsed.feats.slice(0, fresh.feats.length);
    fresh.racesRun = parsed.racesRun || 0;
    fresh.wins = parsed.wins || 0;
    fresh.steals = parsed.steals || 0;
    fresh.stealBacks = parsed.stealBacks || 0;
    return fresh;
  } catch {
    return freshCollection();
  }
}

function saveCollection(collection) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(collection));
  } catch {
    // Private mode or a full store: the wall still works for this session.
  }
}

class Game {
  constructor() {
    this.input = new Input(canvas, VIEW_W, VIEW_H);
    this.sound = new SoundBank();
    this.collection = loadCollection();
    this.selection = { circuit: 0, kart: 0, difficulty: 1 };
    this.screen = 'title';
    this.buttons = [];
    this.camera = makeCamera();
    this.time = 0;
    this.race = null;
    this.attractRace();
    const shot = shotFromUrl();
    if (shot) {
      this.shotMode = shot.name;
      stageShot(this, shot);
    }
  }

  // A live race behind the menus, so the title sits over a real grid.
  attractRace() {
    this.race = new Race({
      circuit: CIRCUITS[this.selection.circuit],
      kartIndex: this.selection.kart,
      difficulty: DIFFICULTIES[this.selection.difficulty],
      sound: this.sound,
      collection: this.collection,
      seed: 7,
    });
    const p = this.race.player;
    snapCamera(this.camera, p.x, p.y, 0.8);
  }

  snapToPlayer(zoom = 0.94) {
    const p = this.race.player;
    snapCamera(this.camera, p.x + Math.cos(p.angle) * 60, p.y + Math.sin(p.angle) * 60, zoom);
  }

  startRace() {
    this.race = new Race({
      circuit: CIRCUITS[this.selection.circuit],
      kartIndex: this.selection.kart,
      difficulty: DIFFICULTIES[this.selection.difficulty],
      sound: this.sound,
      collection: this.collection,
      seed: Math.floor(Math.random() * 1e9),
    });
    this.screen = 'race';
    this.snapToPlayer(0.9);
    this.sound.ensure();
    this.sound.startEngine();
  }

  handleAction(action) {
    this.sound.ensure();
    this.sound.click();
    if (action.startsWith('cup:')) {
      const cup = Number(action.slice(4));
      const first = CIRCUITS.find((c) => c.cupIndex === cup);
      if (first) this.selection.circuit = first.index;
      this.attractRace();
      return;
    }
    if (action.startsWith('circuit:')) {
      this.selection.circuit = Number(action.slice(8));
      this.attractRace();
      return;
    }
    if (action.startsWith('kart:')) {
      this.selection.kart = Number(action.slice(5));
      this.attractRace();
      return;
    }
    if (action.startsWith('difficulty:')) {
      this.selection.difficulty = Number(action.slice(11));
      return;
    }
    switch (action) {
      case 'select': this.screen = 'select'; break;
      case 'codex': this.screen = 'codex'; break;
      case 'title':
        this.screen = 'title';
        this.sound.stopEngine();
        this.attractRace();
        break;
      case 'quick': this.startRace(); break;
      case 'start': this.startRace(); break;
      case 'resume': this.screen = 'race'; break;
      default: break;
    }
  }

  update(dt) {
    this.time += dt;
    const input = this.input;

    if (input.mouse.clicked) {
      for (const b of this.buttons) {
        if (input.mouseIn(b)) {
          this.handleAction(b.action);
          break;
        }
      }
    }

    if (input.justPressed('KeyM')) {
      this.sound.muted = !this.sound.muted;
    }

    if (this.screen === 'title' && input.justPressed('Enter', 'Space')) {
      this.startRace();
    } else if (this.screen === 'select' && input.justPressed('Enter')) {
      this.startRace();
    } else if (this.screen === 'race' && input.justPressed('KeyP', 'Escape')) {
      this.screen = 'pause';
      this.sound.stopEngine();
    } else if (this.screen === 'pause' && input.justPressed('KeyP', 'Escape')) {
      this.screen = 'race';
      this.sound.startEngine();
    } else if ((this.screen === 'codex' || this.screen === 'select') && input.justPressed('Escape')) {
      this.screen = 'title';
    }

    if (this.shotMode) {
      // Screenshot scenes are frozen real states: draw, never simulate.
      input.endFrame();
      return;
    }

    if (this.screen === 'race' && this.race) {
      const wasPhase = this.race.phase;
      this.race.update(dt, input.driveKeys());
      followCamera(this.camera, this.race.player, dt);
      if (this.race.player.bumpFlash > 0.12) this.camera.shake = Math.max(this.camera.shake, 0.5);
      this.sound.setEngine(this.race.speedRatio(), this.race.player.drifting);
      if (wasPhase !== 'finished' && this.race.phase === 'finished') {
        saveCollection(this.collection);
        this.sound.stopEngine();
        // Let the finish banner breathe before the results table.
        this.resultsTimer = 2.2;
      }
      if (this.race.phase === 'finished' && this.resultsTimer !== undefined) {
        this.resultsTimer -= dt;
        if (this.resultsTimer <= 0) {
          this.resultsTimer = undefined;
          this.screen = 'results';
        }
      }
    } else if (this.screen === 'title' || this.screen === 'select' || this.screen === 'codex') {
      // Slow orbit over the grid behind menus.
      const p = this.race.player;
      const orbit = this.time * 0.05;
      this.camera.x += ((p.x + Math.cos(orbit) * 120) - this.camera.x) * Math.min(1, dt * 1.5);
      this.camera.y += ((p.y + Math.sin(orbit) * 90) - this.camera.y) * Math.min(1, dt * 1.5);
    }

    input.endFrame();
  }

  draw() {
    this.buttons = [];
    drawWorld(ctx, this.race, this.camera, this.time);
    if (this.screen === 'race' || this.screen === 'pause' || this.screen === 'results') {
      drawRaceHud(ctx, this.race, this.time);
    }
    if (this.screen === 'title') drawTitle(ctx, this, this.time);
    else if (this.screen === 'select') drawSelect(ctx, this, this.time);
    else if (this.screen === 'codex') drawCodex(ctx, this, this.time);
    else if (this.screen === 'results') drawResults(ctx, this, this.race, this.time);
    else if (this.screen === 'pause') drawPause(ctx, this);
  }
}

const game = new Game();
window.__mirrorKartThief = game;

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  accumulator += dt;
  while (accumulator >= STEP) {
    game.update(STEP);
    accumulator -= STEP;
  }
  game.draw();
}
requestAnimationFrame(frame);
