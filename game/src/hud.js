// Race HUD: position, lap counter, speed, standings, item slot, minimap and
// the steering-state panel whose arrows visibly swap when the curse lands.

import { PALETTE, VIEW_W, VIEW_H, ITEM_KINDS, formatRaceTime, ordinal, clamp } from './config.js';
import { drawMinimap, roundRect } from './render.js';

export function drawRaceHud(ctx, race, time) {
  drawTopBar(ctx, race);
  drawStandings(ctx, race);
  drawSteeringPanel(ctx, race, time);
  drawItemSlot(ctx, race, time);
  drawSpeedometer(ctx, race);
  drawMinimap(ctx, race, VIEW_W - 252, 78, 232, 176);
  if (race.banner && race.banner.timer > 0) drawBanner(ctx, race.banner, time);
  if (race.phase === 'countdown') drawCountdown(ctx, race);
  if (race.player.wrongWay && race.phase === 'racing') drawWrongWay(ctx, time);
  drawControlsHint(ctx, race);
}

function panel(ctx, x, y, w, h, edge = PALETTE.panelEdge) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTopBar(ctx, race) {
  panel(ctx, 18, 14, 560, 54);
  const pos = race.positionOf(race.player);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(ordinal(pos), 36, 54);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(`of ${race.karts.length}`, 108, 54);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(race.player.lap, race.laps)}/${race.laps}`, 168, 54);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(race.track.circuit.name.toUpperCase(), 322, 36);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(formatRaceTime(race.raceTime), 322, 60);
  ctx.fillStyle = race.difficulty.color;
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText(race.difficulty.name, 468, 54);
}

function drawStandings(ctx, race) {
  const order = race.standings();
  panel(ctx, 18, 80, 196, 34 + order.length * 27);
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  ctx.fillText('STANDINGS', 34, 104);
  order.forEach((kart, i) => {
    const y = 132 + i * 27;
    if (kart === race.player) {
      ctx.fillStyle = 'rgba(255,47,179,0.28)';
      roundRect(ctx, 26, y - 18, 180, 24, 7);
      ctx.fill();
    }
    ctx.fillStyle = kart.def.body;
    ctx.beginPath(); ctx.arc(44, y - 6, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = kart === race.player ? '900 16px system-ui, sans-serif' : '700 15px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${kart === race.player ? 'YOU' : kart.def.driver}`, 60, y);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(kart.finished ? 'FIN' : `L${Math.min(kart.lap, race.laps)}`, 200, y);
    ctx.textAlign = 'left';
  });
}

// The panel the whole game is about: which way does left go right now?
export function drawSteeringPanel(ctx, race, time) {
  const mirrored = race.mirrored;
  const w = 372;
  const x = VIEW_W / 2 - w / 2;
  const y = VIEW_H - 132;
  panel(ctx, x, y, w, 114, mirrored ? '#ff2fb3' : 'rgba(57,255,156,0.7)');
  ctx.textAlign = 'center';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillStyle = mirrored ? '#ff2fb3' : PALETTE.good;
  ctx.fillText(mirrored ? 'STEERING STOLEN \u00b7 MIRRORED' : 'STEERING NORMAL \u00b7 YOURS', VIEW_W / 2, y + 26);

  // Two key caps with arrows. Mirrored: the left key points right, and vice versa.
  drawKeyCap(ctx, x + 52, y + 36, mirrored ? '\u2192' : '\u2190', 'A / \u2190 KEY', mirrored);
  drawKeyCap(ctx, x + w - 132, y + 36, mirrored ? '\u2190' : '\u2192', 'D / \u2192 KEY', mirrored);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillText(mirrored ? 'LEFT = RIGHT' : 'LEFT = LEFT', VIEW_W / 2, y + 66);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 13.5px system-ui, sans-serif';
  const hint = mirrored
    ? 'Bump / pass your ghost, or grab a TOKEN to steal it back'
    : `Next lap the ghost steals it again \u00b7 steals so far: ${race.stealCount}`;
  ctx.fillText(hint, VIEW_W / 2, y + 100);
  if (mirrored && Math.sin(time * 6) > 0.4) {
    ctx.strokeStyle = 'rgba(255,47,179,0.75)';
    ctx.lineWidth = 3;
    roundRect(ctx, x - 4, y - 4, w + 8, 122, 17);
    ctx.stroke();
  }
}

function drawKeyCap(ctx, x, y, arrow, label, mirrored) {
  ctx.fillStyle = mirrored ? 'rgba(255,47,179,0.22)' : 'rgba(57,255,156,0.14)';
  roundRect(ctx, x, y, 80, 46, 10);
  ctx.fill();
  ctx.strokeStyle = mirrored ? '#ff2fb3' : PALETTE.good;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(arrow, x + 40, y + 29);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '800 10.5px system-ui, sans-serif';
  ctx.fillText(label, x + 40, y + 43);
}

function drawItemSlot(ctx, race, time) {
  const x = VIEW_W - 150;
  const y = VIEW_H - 150;
  panel(ctx, x, y, 126, 126, race.player.item ? ITEM_KINDS[race.player.item].color : PALETTE.panelEdge);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText('ITEM \u00b7 SPACE', x + 63, y + 24);
  const item = race.player.item;
  if (item) {
    const kind = ITEM_KINDS[item];
    const bob = Math.sin(time * 5) * 3;
    ctx.fillStyle = kind.color;
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.fillText(kind.glyph, x + 63, y + 82 + bob);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.fillText(kind.short, x + 63, y + 110);
  } else {
    ctx.strokeStyle = 'rgba(148,163,184,0.5)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    roundRect(ctx, x + 33, y + 38, 60, 60, 12);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText('hit a ? box', x + 63, y + 114);
  }
  if (race.player.shieldTimer > 0 || race.player.starTimer > 0) {
    ctx.fillStyle = PALETTE.edgeCyan;
    ctx.font = '900 14px system-ui, sans-serif';
    const label = race.player.starTimer > 0
      ? `STAR ${race.player.starTimer.toFixed(0)}s`
      : `SHIELD ${race.player.shieldTimer.toFixed(0)}s`;
    ctx.fillText(label, x + 63, y - 10);
  }
}

function drawSpeedometer(ctx, race) {
  const kmh = Math.round(Math.abs(race.player.speed) * 0.42);
  panel(ctx, 18, VIEW_H - 118, 196, 100);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText(String(kmh), 36, VIEW_H - 58);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText('KM/H', 128, VIEW_H - 58);
  const ratio = clamp(Math.abs(race.player.speed) / 620, 0, 1);
  ctx.fillStyle = 'rgba(148,163,184,0.3)';
  roundRect(ctx, 36, VIEW_H - 44, 160, 12, 6); ctx.fill();
  ctx.fillStyle = race.player.boostTimer > 0 ? '#facc15' : PALETTE.edgeCyan;
  if (ratio > 0.02) { roundRect(ctx, 36, VIEW_H - 44, 160 * ratio, 12, 6); ctx.fill(); }
  ctx.fillStyle = race.player.drifting ? '#ff2fb3' : PALETTE.muted;
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.fillText(race.player.drifting ? 'DRIFTING!' : race.player.onRoad ? 'ON LINE' : 'OFF ROAD', 36, VIEW_H - 96);
}

// Full-screen curse feedback: the screenshot moment.
export function drawBanner(ctx, banner, time) {
  const total = banner.duration || 2.4;
  const age = total > 10 ? 1 : total - banner.timer;
  const scaleIn = clamp(age / 0.16, 0, 1);
  const fadeOut = total > 10 ? 1 : clamp(banner.timer / 0.4, 0, 1);
  ctx.save();
  ctx.globalAlpha = Math.min(scaleIn, fadeOut);
  ctx.translate(VIEW_W / 2, VIEW_H * 0.29);
  const pop = 0.82 + 0.18 * scaleIn;
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,13,26,0.72)';
  const w = Math.max(560, banner.title.length * 44);
  roundRect(ctx, -w / 2, -86, w, 172, 22);
  ctx.fill();
  ctx.strokeStyle = banner.color;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.shadowColor = banner.color;
  ctx.shadowBlur = 26;
  ctx.fillStyle = banner.color;
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.fillText(banner.title, 0, 8);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(banner.subtitle, 0, 56);
  ctx.restore();
}

function drawCountdown(ctx, race) {
  const t = race.countdown;
  const label = t > 0.25 ? String(Math.ceil(t)) : 'GO!';
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = label === 'GO!' ? PALETTE.good : PALETTE.gold;
  ctx.shadowBlur = 34;
  ctx.fillStyle = label === 'GO!' ? PALETTE.good : PALETTE.ink;
  ctx.font = '900 150px system-ui, sans-serif';
  ctx.fillText(label, VIEW_W / 2, VIEW_H * 0.42);
  ctx.shadowBlur = 0;
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(`${race.track.circuit.cup.name} \u00b7 ${race.track.circuit.name} \u00b7 ${race.laps} LAPS`, VIEW_W / 2, VIEW_H * 0.42 + 58);
  ctx.fillStyle = '#ff2fb3';
  ctx.fillText('Lap 2: the ghost steals your steering', VIEW_W / 2, VIEW_H * 0.42 + 96);
  ctx.restore();
}

function drawWrongWay(ctx, time) {
  if (Math.sin(time * 8) < -0.2) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.danger;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText('WRONG WAY!', VIEW_W / 2, 150);
  ctx.restore();
}

function drawControlsHint(ctx, race) {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(148,163,184,0.9)';
  ctx.font = '700 14px system-ui, sans-serif';
  const text = race.mirrored
    ? 'WASD / arrows drive (mirrored!) \u00b7 SPACE item \u00b7 SHIFT drift \u00b7 P pause'
    : 'WASD / arrows drive \u00b7 SPACE item \u00b7 SHIFT drift \u00b7 P pause \u00b7 M mute';
  ctx.fillText(text, 18, VIEW_H - 8);
  ctx.restore();
}
