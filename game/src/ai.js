// AI drivers and the autopilot. Both steer by aiming at a point on the
// centerline ahead of the kart, braking for curvature. The same brain drives
// rival karts in a race and the mirrored-steering self-test, so a circuit
// the autopilot finishes is a circuit the AI can race.

import { clamp, wrapAngle } from './config.js';
import { pointAt, curvatureAhead } from './tracks.js';

// Returns a physics input { steer, throttle, brake, drift } for one kart.
// opts: { skill 0..1, aggression, targetLateral, speedScale, mirrored }
// When mirrored is true the returned steer is the KEY the driver must press:
// the game will flip it, so a driver who has learned the curse presses the
// opposite way — exactly the skill the player is learning.
export function driveKart(kart, track, opts = {}) {
  const skill = opts.skill ?? 0.85;
  const lookAhead = 0.012 + clamp(kart.speed, 0, 520) / 520 * 0.022;
  const lateral = opts.targetLateral ?? kart.aiOffset ?? 0;
  // Knocked far off the road: aim straight back at the centerline first.
  const recovering = Math.abs(kart.lateral) > track.halfWidth * 1.15;
  const target = recovering
    ? pointAt(track, kart.fraction + 0.004, 0)
    : pointAt(track, kart.fraction + lookAhead, lateral);
  const desired = Math.atan2(target.y - kart.y, target.x - kart.x);
  const error = wrapAngle(desired - kart.angle);

  let steer = clamp(error * (2.1 + skill * 1.1), -1, 1);
  const curve = curvatureAhead(track, kart.fraction + 0.008, 0.03);
  const cornerSpeed = 520 - curve * 330 * (1.15 - skill * 0.35);
  const speedCap = cornerSpeed * (opts.speedScale ?? 1);

  const input = {
    steer,
    throttle: kart.speed < speedCap,
    brake: kart.speed > speedCap + 70 && Math.abs(error) > 0.25,
    drift: Math.abs(error) > 0.62 && kart.speed > 260 && skill > 0.6,
  };
  if (opts.mirrored) input.steer = -input.steer;
  return input;
}

// Rubber-banding keeps the pack honest: rivals far behind get a little
// pace, runaway leaders ease off, scaled by the difficulty's mercy.
export function rubberBandScale(kart, playerProgress, difficulty) {
  const gap = kart.totalProgress - playerProgress;
  const pull = clamp(-gap * 1.4, -1, 1) * difficulty.rubberBand;
  return 1 + pull;
}

export function aiTopSpeedScale(difficulty, kart) {
  return difficulty.aiTopSpeed * (0.96 + kart.aiSkill * 0.07);
}

// Autopilot: drive one kart around one circuit with steering mirrored the
// whole way (the curse never lifts). Returns lap evidence for the record.
export function autopilotLap(kart, track, stepFn, maxSeconds = 180) {
  const dt = 1 / 60;
  let t = 0;
  let offRoadSeconds = 0;
  const startProgress = kart.totalProgress;
  while (t < maxSeconds) {
    const keys = driveKart(kart, track, { skill: 0.92, mirrored: true, speedScale: 0.98 });
    // The curse flips the pressed key before physics sees it.
    const applied = { ...keys, steer: -keys.steer };
    stepFn(kart, applied, dt, track, { topSpeedScale: 0.98 });
    if (!kart.onRoad) offRoadSeconds += dt;
    t += dt;
    if (kart.totalProgress - startProgress >= 1) {
      return { finished: true, seconds: t, offRoadSeconds, progress: kart.totalProgress - startProgress };
    }
  }
  return { finished: false, seconds: t, offRoadSeconds, progress: kart.totalProgress - startProgress };
}
