// Kart physics: a drift-friendly arcade model. Velocity is split into the
// heading direction (which the engine drives) and the sideways direction
// (which grip bleeds away); holding a hard turn at speed breaks grip on
// purpose, so karts drift with intent instead of sliding at random.

import { clamp, wrapAngle } from './config.js';
import { nearestOnTrack, fractionDelta } from './tracks.js';

export const BASE_TOP_SPEED = 430; // world units per second
export const BASE_ACCEL = 340;

export function makeKartState(def, isPlayer) {
  return {
    def, isPlayer,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0,
    steerVisual: 0, driftAmount: 0, drifting: false,
    speed: 0, boostTimer: 0, spinTimer: 0, spinDir: 1,
    shieldTimer: 0, starTimer: 0, airTimer: 0, slowTimer: 0,
    trackIndex: 0, fraction: 0, lateral: 0, onRoad: true,
    lap: 1, progress: 0, totalProgress: 0, finished: false, finishTime: 0,
    item: null, itemCooldown: 0, aiOffset: 0, aiSkill: 1, name: def.driver,
    lastFraction: 0, wrongWay: false, bumpFlash: 0,
  };
}

export function placeOnGrid(kart, track, slot) {
  // Two columns behind the start line, player seeded mid-pack for comebacks.
  const row = Math.floor(slot / 2);
  const col = slot % 2 === 0 ? -0.42 : 0.42;
  const fraction = 1 - 0.012 - row * 0.011;
  const n = track.points.length;
  const i = Math.floor(fraction * n) % n;
  const p = track.points[i];
  kart.x = p.x + p.nx * col * track.halfWidth;
  kart.y = p.y + p.ny * col * track.halfWidth;
  kart.angle = p.angle;
  kart.vx = 0; kart.vy = 0; kart.speed = 0;
  kart.trackIndex = i;
  kart.fraction = fraction;
  kart.lastFraction = fraction;
  kart.lap = 1;
  kart.progress = fraction - 1; // negative until the line is crossed
  kart.totalProgress = kart.progress;
  kart.finished = false;
  kart.spinTimer = 0; kart.boostTimer = 0; kart.item = null;
}

// input: { steer: -1..1 (already mirror-mapped by the caller), throttle, brake, drift }
export function stepKart(kart, input, dt, track, opts = {}) {
  const stats = kart.def.stats;
  const topSpeed = BASE_TOP_SPEED * stats.topSpeed
    * (opts.topSpeedScale ?? 1)
    * (kart.boostTimer > 0 ? 1.45 : 1)
    * (kart.starTimer > 0 ? 1.25 : 1)
    * (kart.onRoad ? 1 : 0.68)
    * (kart.slowTimer > 0 ? 0.6 : 1);

  const fx = Math.cos(kart.angle);
  const fy = Math.sin(kart.angle);
  let forward = kart.vx * fx + kart.vy * fy;
  let side = -kart.vx * fy + kart.vy * fx;

  if (kart.spinTimer > 0) {
    kart.spinTimer -= dt;
    kart.angle += kart.spinDir * 9.5 * dt;
    forward *= Math.max(0, 1 - 2.6 * dt);
    side *= Math.max(0, 1 - 2.6 * dt);
  } else {
    const speedRatio = clamp(Math.abs(forward) / BASE_TOP_SPEED, 0, 1.4);
    const wantDrift = input.drift && Math.abs(input.steer) > 0.3 && forward > 190;
    kart.drifting = wantDrift;
    const turnRate = (1.55 + speedRatio * 1.15) * (wantDrift ? 1.5 : 1) * stats.drift;
    const steerAuthority = clamp(Math.abs(forward) / 90, 0, 1) * Math.sign(forward || 1);
    kart.angle += input.steer * turnRate * steerAuthority * dt;
    kart.steerVisual += (input.steer - kart.steerVisual) * Math.min(1, dt * 10);

    if (input.throttle) {
      const power = BASE_ACCEL * stats.accel * (kart.boostTimer > 0 ? 1.8 : 1);
      forward += power * dt * clamp(1 - forward / (topSpeed * 1.15), 0.12, 1);
    }
    if (input.brake) {
      forward -= (forward > 10 ? 520 : 190) * dt;
    }
    // Rolling drag and the soft top-speed wall.
    forward -= forward * (kart.onRoad ? 0.32 : 0.85) * dt;
    if (forward > topSpeed) forward -= (forward - topSpeed) * 2.2 * dt;
    forward = clamp(forward, -150, BASE_TOP_SPEED * 1.65);
  }

  const grip = (kart.drifting ? 2.1 : 7.5) * stats.grip * (kart.onRoad ? 1 : 0.55);
  side *= Math.exp(-grip * dt);
  kart.driftAmount = clamp(Math.abs(side) / 220, 0, 1);

  const nfx = Math.cos(kart.angle);
  const nfy = Math.sin(kart.angle);
  kart.vx = nfx * forward - nfy * side;
  kart.vy = nfy * forward + nfx * side;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = forward;

  for (const key of ['boostTimer', 'shieldTimer', 'starTimer', 'airTimer', 'slowTimer', 'itemCooldown', 'bumpFlash']) {
    if (kart[key] > 0) kart[key] = Math.max(0, kart[key] - dt);
  }

  updateProgress(kart, track);
  return kart;
}

export function updateProgress(kart, track) {
  const near = nearestOnTrack(track, kart.x, kart.y, kart.trackIndex);
  kart.trackIndex = near.index;
  kart.lateral = near.lateral;
  kart.onRoad = near.onRoad || kart.airTimer > 0;
  const delta = fractionDelta(kart.lastFraction, near.fraction);
  // Ignore teleport-sized jumps (respawns) so progress never leaps a lap.
  if (Math.abs(delta) < 0.25) kart.totalProgress += delta;
  kart.lastFraction = near.fraction;
  kart.fraction = near.fraction;
  kart.progress = kart.totalProgress;
  kart.wrongWay = delta < -0.0004 && kart.speed > 60;
  return near;
}

// Kart-versus-kart contact: a soft shove apart, heavier kart wins, and a
// star kart spins whoever it touches (unless shielded).
export function collideKarts(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  const minDist = 44;
  if (d2 > minDist * minDist || d2 === 0) return false;
  const d = Math.sqrt(d2);
  const nx = dx / d;
  const ny = dy / d;
  const push = (minDist - d) / 2;
  const wa = a.def.stats.weight;
  const wb = b.def.stats.weight;
  a.x -= nx * push * (wb / (wa + wb)) * 2;
  a.y -= ny * push * (wb / (wa + wb)) * 2;
  b.x += nx * push * (wa / (wa + wb)) * 2;
  b.y += ny * push * (wa / (wa + wb)) * 2;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const impulse = -rel * 0.34;
    a.vx -= nx * impulse; a.vy -= ny * impulse;
    b.vx += nx * impulse; b.vy += ny * impulse;
    a.bumpFlash = 0.18; b.bumpFlash = 0.18;
  }
  if (a.starTimer > 0 && b.shieldTimer <= 0 && b.spinTimer <= 0) spinKart(b, 1);
  if (b.starTimer > 0 && a.shieldTimer <= 0 && a.spinTimer <= 0) spinKart(a, -1);
  return true;
}

export function spinKart(kart, dir = 1) {
  if (kart.shieldTimer > 0 || kart.starTimer > 0) return false;
  kart.spinTimer = 0.7;
  kart.spinDir = dir;
  kart.drifting = false;
  return true;
}

export function headingError(kart, targetAngle) {
  return wrapAngle(targetAngle - kart.angle);
}
