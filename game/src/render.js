// World rendering: deep asphalt, neon kerbs, vector karts distinct by
// colour, a translucent ghost, and items that read before they hit.

import { PALETTE, VIEW_W, VIEW_H, clamp } from './config.js';
import { pointAt } from './tracks.js';

export function makeCamera() {
  return { x: 0, y: 0, zoom: 0.92, shake: 0 };
}

export function followCamera(cam, kart, dt) {
  const lead = 90;
  const tx = kart.x + Math.cos(kart.angle) * lead;
  const ty = kart.y + Math.sin(kart.angle) * lead;
  const k = Math.min(1, dt * 4.2);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  cam.zoom += ((kart.boostTimer > 0 ? 0.82 : 0.94) - cam.zoom) * Math.min(1, dt * 2);
  if (cam.shake > 0) cam.shake = Math.max(0, cam.shake - dt * 2.4);
}

export function snapCamera(cam, x, y, zoom = 0.94) {
  cam.x = x; cam.y = y; cam.zoom = zoom; cam.shake = 0;
}

function applyCamera(ctx, cam, time) {
  const shakeX = cam.shake > 0 ? Math.sin(time * 71) * cam.shake * 9 : 0;
  const shakeY = cam.shake > 0 ? Math.cos(time * 83) * cam.shake * 9 : 0;
  ctx.translate(VIEW_W / 2 + shakeX, VIEW_H / 2 + shakeY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
}

export function drawWorld(ctx, race, cam, time) {
  ctx.save();
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  applyCamera(ctx, cam, time);
  drawGroundGrid(ctx, cam);
  drawRoad(ctx, race);
  drawStartLine(ctx, race.track);
  drawCornerSigns(ctx, race);
  drawHazards(ctx, race, time);
  drawItemBoxes(ctx, race, time);
  drawDroppedSlicks(ctx, race);
  if (race.ghost && race.ghost.active) drawGhostKart(ctx, race.ghost, time);
  const sorted = race.karts.slice().sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, time, kart === race.player);
  drawParticles(ctx, race);
  ctx.restore();
  if (race.mirrored) drawMirrorVignette(ctx, time);
}

function drawGroundGrid(ctx, cam) {
  const step = 160;
  const left = cam.x - VIEW_W / cam.zoom;
  const right = cam.x + VIEW_W / cam.zoom;
  const top = cam.y - VIEW_H / cam.zoom;
  const bottom = cam.y + VIEW_H / cam.zoom;
  ctx.strokeStyle = PALETTE.groundGrid;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = Math.floor(left / step) * step; x < right; x += step) {
    ctx.moveTo(x, top); ctx.lineTo(x, bottom);
  }
  for (let y = Math.floor(top / step) * step; y < bottom; y += step) {
    ctx.moveTo(left, y); ctx.lineTo(right, y);
  }
  ctx.stroke();
  // Scattered neon city blocks in the infield and beyond the kerbs.
  ctx.fillStyle = 'rgba(30, 41, 82, 0.5)';
  for (let i = 0; i < 46; i++) {
    const bx = Math.sin(i * 127.1) * 1500;
    const by = Math.cos(i * 311.7) * 1100;
    const s = 46 + ((i * 37) % 70);
    ctx.fillRect(bx, by, s, s * 0.7);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,47,179,0.35)' : 'rgba(34,211,238,0.3)';
    ctx.fillRect(bx + 6, by + 6, s - 12, 5);
    ctx.fillStyle = 'rgba(30, 41, 82, 0.5)';
  }
}

function roadPath(ctx, track, lateral) {
  const pts = track.points;
  ctx.beginPath();
  for (let i = 0; i <= pts.length; i += 2) {
    const p = pts[i % pts.length];
    const x = p.x + p.nx * lateral;
    const y = p.y + p.ny * lateral;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawRoad(ctx, race) {
  const track = race.track;
  const cup = track.circuit.cup;
  // Neon under-glow, kerb stripes, asphalt, edge lines, center dashes.
  ctx.lineJoin = 'round';
  roadPath(ctx, track, 0);
  ctx.strokeStyle = cup.glow;
  ctx.lineWidth = track.halfWidth * 2 + 34;
  ctx.globalAlpha = 0.55;
  ctx.stroke();
  ctx.globalAlpha = 1;

  for (const side of [-1, 1]) {
    const pts = track.points;
    for (let i = 0; i < pts.length; i += 6) {
      const a = pts[i];
      const b = pts[(i + 6) % pts.length];
      ctx.beginPath();
      ctx.moveTo(a.x + a.nx * side * (track.halfWidth + 7), a.y + a.ny * side * (track.halfWidth + 7));
      ctx.lineTo(b.x + b.nx * side * (track.halfWidth + 7), b.y + b.ny * side * (track.halfWidth + 7));
      ctx.strokeStyle = (i / 6) % 2 === 0 ? PALETTE.kerbA : PALETTE.kerbB;
      ctx.lineWidth = 13;
      ctx.stroke();
    }
  }

  roadPath(ctx, track, 0);
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = track.halfWidth * 2;
  ctx.stroke();
  roadPath(ctx, track, 0);
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = track.halfWidth * 1.25;
  ctx.stroke();

  for (const [lateral, color] of [[-track.halfWidth + 4, PALETTE.edgeCyan], [track.halfWidth - 4, PALETTE.edgeMagenta]]) {
    roadPath(ctx, track, lateral);
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(248,250,252,0.5)';
  ctx.lineWidth = 5;
  ctx.setLineDash([34, 40]);
  roadPath(ctx, track, 0);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawStartLine(ctx, track) {
  const p = track.points[0];
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  const cell = 16;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 11; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#f8fafc' : '#0b0e18';
      ctx.fillRect(-cell / 2 + row * cell, -track.halfWidth + col * cell, cell, cell);
    }
  }
  // Finish gantry posts and banner bar.
  ctx.fillStyle = PALETTE.edgeCyan;
  ctx.fillRect(-7, -track.halfWidth - 44, 14, 44);
  ctx.fillRect(-7, track.halfWidth, 14, 44);
  ctx.fillStyle = 'rgba(10,13,26,0.9)';
  ctx.fillRect(-16, -track.halfWidth - 58, 32, (track.halfWidth + 58) * 2);
  ctx.strokeStyle = PALETTE.edgeMagenta;
  ctx.lineWidth = 3;
  ctx.strokeRect(-16, -track.halfWidth - 58, 32, (track.halfWidth + 58) * 2);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillText('FINISH', 0, 7);
  ctx.restore();
  ctx.restore();
}

function drawCornerSigns(ctx, race) {
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const corner of race.track.circuit.corners) {
    const spot = pointAt(race.track, corner.at, race.track.halfWidth + 62);
    ctx.fillStyle = 'rgba(10,13,26,0.78)';
    const w = ctx.measureText(corner.name.toUpperCase()).width + 22;
    roundRect(ctx, spot.x - w / 2, spot.y - 17, w, 34, 9);
    ctx.fill();
    ctx.strokeStyle = race.track.circuit.cup.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(corner.name.toUpperCase(), spot.x, spot.y + 7);
  }
}

const HAZARD_GLYPH = {
  oil: '~', cone: '!', boostpad: '>>', ink: 'INK', barrier: '#',
  magnet: 'U', ramp: '^', tokenwell: 'TOKEN',
};

function drawHazards(ctx, race, time) {
  for (const hz of race.hazards) {
    ctx.save();
    ctx.translate(hz.x, hz.y);
    ctx.rotate(hz.angle);
    const pulse = 1 + Math.sin(time * 4 + hz.id) * 0.06;
    if (hz.kind === 'boostpad') {
      ctx.fillStyle = 'rgba(250,204,21,0.9)';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-24 + i * 20, -30);
        ctx.lineTo(-4 + i * 20, 0);
        ctx.lineTo(-24 + i * 20, 30);
        ctx.lineTo(-14 + i * 20, 0);
        ctx.closePath();
        ctx.fill();
      }
    } else if (hz.kind === 'barrier') {
      ctx.fillStyle = '#164e63';
      roundRect(ctx, -34, -13, 68, 26, 7); ctx.fill();
      ctx.strokeStyle = hz.def.color; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = hz.def.color;
      for (let i = -2; i <= 2; i++) ctx.fillRect(i * 14 - 3, -9, 6, 18);
    } else if (hz.kind === 'cone') {
      for (const [ox, oy] of [[-16, -12], [14, 8], [0, -22]]) {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(ox, oy - 15); ctx.lineTo(ox - 11, oy + 12); ctx.lineTo(ox + 11, oy + 12);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(ox - 7, oy + 1, 14, 5);
      }
    } else {
      ctx.globalAlpha = 0.82;
      ctx.fillStyle = hz.def.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, hz.radius * pulse, hz.radius * 0.72 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0b0e18';
      ctx.font = '900 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(HAZARD_GLYPH[hz.kind] || '?', 0, 5);
    }
    ctx.restore();
  }
}

function drawItemBoxes(ctx, race, time) {
  for (const box of race.itemBoxes) {
    if (box.respawn > 0) continue;
    const bob = Math.sin(time * 3.4 + box.spin) * 5;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.rotate(Math.sin(box.spin) * 0.35);
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 18;
    ctx.fillStyle = 'rgba(14, 116, 144, 0.92)';
    roundRect(ctx, -21, -21, 42, 42, 9); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#a5f3fc';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 27px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', 0, 10);
    ctx.restore();
  }
}

function drawDroppedSlicks(ctx, race) {
  for (const slick of race.droppedSlicks) {
    ctx.save();
    ctx.translate(slick.x, slick.y);
    ctx.fillStyle = 'rgba(192,132,252,0.85)';
    ctx.beginPath();
    ctx.ellipse(0, 0, slick.radius, slick.radius * 0.7, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b0e18';
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('INK', 0, 4);
    ctx.restore();
  }
}

export function drawKartShape(ctx, def, steerVisual, scale = 1) {
  ctx.save();
  ctx.scale(scale, scale);
  // Shadow, wheels, body, nose, cockpit, spoiler, number roundel.
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath(); ctx.ellipse(2, 7, 30, 19, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#111827';
  for (const [wx, wy] of [[17, -19], [17, 19], [-17, -20], [-17, 20]]) {
    roundRect(ctx, wx - 9, wy - 6, 18, 12, 4); ctx.fill();
  }
  ctx.fillStyle = def.body;
  roundRect(ctx, -27, -16, 54, 32, 13); ctx.fill();
  ctx.fillStyle = def.trim;
  ctx.beginPath();
  ctx.moveTo(27, 0); ctx.lineTo(8, -14); ctx.lineTo(8, 14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = def.dark;
  roundRect(ctx, -30, -20, 12, 40, 5); ctx.fill();
  ctx.fillStyle = def.trim;
  ctx.fillRect(-30, -20, 12, 6);
  ctx.fillRect(-30, 14, 12, 6);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath(); ctx.ellipse(-3, 0, 13, 10.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = def.body;
  ctx.beginPath(); ctx.arc(-4, 0, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-9, -3.5, 11, 7);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath(); ctx.arc(15, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0b0e18';
  ctx.font = '900 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(def.number), 15, 4);
  // Front wheels show the steering angle.
  ctx.save();
  ctx.translate(18, -19); ctx.rotate(steerVisual * 0.5);
  ctx.fillStyle = '#020617'; roundRect(ctx, -9, -6, 18, 12, 4); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(18, 19); ctx.rotate(steerVisual * 0.5);
  ctx.fillStyle = '#020617'; roundRect(ctx, -9, -6, 18, 12, 4); ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawKart(ctx, kart, time, isPlayer) {
  ctx.save();
  ctx.translate(kart.x, kart.y - (kart.airTimer > 0 ? 16 : 0));
  if (kart.boostTimer > 0) {
    const flame = 26 + Math.sin(time * 40 + kart.def.number) * 9;
    ctx.save();
    ctx.rotate(kart.angle);
    const grad = ctx.createLinearGradient(-26, 0, -26 - flame, 0);
    grad.addColorStop(0, '#fde68a');
    grad.addColorStop(0.5, '#fb923c');
    grad.addColorStop(1, 'rgba(255,47,179,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-26, -9); ctx.lineTo(-26 - flame, 0); ctx.lineTo(-26, 9);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.rotate(kart.angle);
  if (kart.bumpFlash > 0) {
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.stroke();
  }
  drawKartShape(ctx, kart.def, kart.steerVisual);
  if (kart.shieldTimer > 0) {
    ctx.strokeStyle = 'rgba(34,211,238,0.85)';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 40 + Math.sin(time * 6) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  if (kart.starTimer > 0) {
    ctx.strokeStyle = '#ff2fb3';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.arc(0, 0, 43, time * 3, time * 3 + Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // Name plate; the player also gets a bouncing marker arrow.
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = isPlayer ? `YOU \u00b7 ${kart.def.driver}` : kart.def.driver;
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = isPlayer ? 'rgba(255,47,179,0.92)' : 'rgba(10,13,26,0.72)';
  roundRect(ctx, kart.x - w / 2, kart.y - 58, w, 23, 8); ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(label, kart.x, kart.y - 42);
  if (isPlayer) {
    const bob = Math.sin(time * 5) * 4;
    ctx.fillStyle = '#ff2fb3';
    ctx.beginPath();
    ctx.moveTo(kart.x - 11, kart.y - 78 + bob);
    ctx.lineTo(kart.x + 11, kart.y - 78 + bob);
    ctx.lineTo(kart.x, kart.y - 62 + bob);
    ctx.closePath(); ctx.fill();
  }
}

export function drawGhostKart(ctx, ghost, time) {
  ctx.save();
  ctx.globalAlpha = 0.62 * ghost.fade + Math.sin(time * 7) * 0.08;
  ctx.translate(ghost.x, ghost.y);
  ctx.rotate(ghost.angle);
  ctx.shadowColor = PALETTE.ghost;
  ctx.shadowBlur = 22;
  const ghostDef = {
    body: 'rgba(103,232,249,0.75)', trim: '#f0fdff', dark: 'rgba(14,116,144,0.8)', number: 'G',
  };
  drawKartShape(ctx, ghostDef, 0);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.95;
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = ghost.stolen ? 'GHOST \u00b7 HANDS RETURNED' : 'YOUR GHOST \u00b7 HOLDS YOUR STEERING';
  const w = ctx.measureText(label).width + 18;
  ctx.fillStyle = 'rgba(8,47,73,0.88)';
  roundRect(ctx, ghost.x - w / 2, ghost.y - 62, w, 25, 8); ctx.fill();
  ctx.strokeStyle = PALETTE.ghost;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#cffafe';
  ctx.fillText(label, ghost.x, ghost.y - 45);
  ctx.restore();
}

function drawParticles(ctx, race) {
  for (const p of race.particles) {
    ctx.save();
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawMirrorVignette(ctx, time) {
  const pulse = 0.16 + Math.sin(time * 5) * 0.05;
  const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.32, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85);
  grad.addColorStop(0, 'rgba(255,47,179,0)');
  grad.addColorStop(1, `rgba(255,47,179,${pulse})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function drawMinimap(ctx, race, x, y, w, h) {
  const track = race.track;
  const b = track.bounds;
  const scale = Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY)) * 0.92;
  const ox = x + w / 2 - ((b.minX + b.maxX) / 2) * scale;
  const oy = y + h / 2 - ((b.minY + b.maxY) / 2) * scale;
  ctx.save();
  ctx.fillStyle = 'rgba(10,13,26,0.82)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  track.points.forEach((p, i) => {
    const px = ox + p.x * scale;
    const py = oy + p.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(148,163,184,0.9)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = track.circuit.cup.color;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  if (race.ghost && race.ghost.active) {
    ctx.fillStyle = PALETTE.ghost;
    ctx.beginPath();
    ctx.arc(ox + race.ghost.x * scale, oy + race.ghost.y * scale, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const kart of race.karts) {
    ctx.fillStyle = kart === race.player ? '#ff2fb3' : kart.def.body;
    ctx.beginPath();
    ctx.arc(ox + kart.x * scale, oy + kart.y * scale, kart === race.player ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (kart === race.player) {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(track.circuit.name.toUpperCase(), x + 12, y + 20);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
