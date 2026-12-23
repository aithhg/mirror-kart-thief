// Menu screens drawn over the live track: title cover, circuit / kart /
// difficulty select, the 864-slot medal wall codex, pause and results.

import {
  GAME_NAME, MECHANISM_LINE, MECHANISM_LINE_2, SCALE_STRIP, PALETTE,
  VIEW_W, VIEW_H, CUPS, DIFFICULTIES, formatRaceTime, ordinal,
} from './config.js';
import { CIRCUITS } from './tracks.js';
import { KARTS, kartStatBars } from './karts.js';
import { FEATS, litMedalCount, medalIndex } from './codex.js';
import { drawKartShape, roundRect } from './render.js';

export function button(ctx, game, x, y, w, h, label, action, opts = {}) {
  const hover = game.input.mouseIn({ x, y, w, h });
  game.buttons.push({ x, y, w, h, action });
  ctx.save();
  ctx.fillStyle = opts.primary
    ? (hover ? '#ff5cc4' : '#ff2fb3')
    : hover ? 'rgba(34,211,238,0.34)' : 'rgba(10,13,26,0.85)';
  roundRect(ctx, x, y, w, h, 13);
  ctx.fill();
  ctx.strokeStyle = opts.primary ? '#ffd7f2' : PALETTE.panelEdge;
  ctx.lineWidth = hover ? 3.5 : 2;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = `900 ${opts.fontSize || 21}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + (opts.fontSize || 21) * 0.36);
  ctx.restore();
  return hover;
}

function dim(ctx, alpha = 0.45) {
  ctx.fillStyle = `rgba(5,7,15,${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

// The cover: name, mechanism and scale strip readable at thumbnail size,
// over the starting grid with the ghost already waiting.
export function drawTitle(ctx, game, time) {
  dim(ctx, 0.38);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = '#ff2fb3';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.fillText('MIRROR KART', VIEW_W / 2, 128);
  ctx.fillStyle = '#ff2fb3';
  ctx.fillText('THIEF', VIEW_W / 2, 218);
  ctx.shadowBlur = 0;

  // Mirrored arrows flanking the mechanism line.
  ctx.font = '900 68px system-ui, sans-serif';
  ctx.fillStyle = '#22d3ee';
  ctx.fillText('\u2192', VIEW_W / 2 - 492, 296);
  ctx.fillStyle = '#ff2fb3';
  ctx.fillText('\u2190', VIEW_W / 2 + 492, 296);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 33px system-ui, sans-serif';
  ctx.fillText(MECHANISM_LINE, VIEW_W / 2, 284);
  ctx.fillStyle = '#a5f3fc';
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.fillText(MECHANISM_LINE_2, VIEW_W / 2, 326);

  // Scale strip: the whole game in one line.
  ctx.fillStyle = 'rgba(10,13,26,0.88)';
  roundRect(ctx, VIEW_W / 2 - 520, 348, 1040, 54, 14);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#fde68a';
  ctx.font = '900 31px system-ui, sans-serif';
  ctx.fillText(SCALE_STRIP, VIEW_W / 2, 385);

  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText('Bump or pass your ghost \u00b7 grab a steering token \u00b7 steal your hands back', VIEW_W / 2, 438);
  ctx.restore();

  button(ctx, game, VIEW_W / 2 - 330, 470, 300, 64, 'RACE', 'select', { primary: true, fontSize: 28 });
  button(ctx, game, VIEW_W / 2 + 30, 470, 300, 64, 'MEDAL WALL', 'codex', { fontSize: 24 });
  button(ctx, game, VIEW_W / 2 - 170, 552, 340, 52, 'QUICK RACE (ENTER)', 'quick', { fontSize: 20 });

  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(226,232,240,0.92)';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('WASD / arrows drive \u00b7 SPACE use item \u00b7 SHIFT drift \u00b7 mouse clicks menus', VIEW_W / 2, 646);
  const lit = litMedalCount(game.collection);
  ctx.fillStyle = '#fbbf24';
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.fillText(`Medals lit: ${lit} / 864 \u00b7 Races run: ${game.collection.racesRun} \u00b7 Wins: ${game.collection.wins}`, VIEW_W / 2, 678);
  ctx.restore();
}

export function drawSelect(ctx, game, time) {
  dim(ctx, 0.62);
  const sel = game.selection;
  const circuit = CIRCUITS[sel.circuit];
  const kart = KARTS[sel.kart];
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText('CHOOSE YOUR THEFT', VIEW_W / 2, 62);
  ctx.fillStyle = '#fde68a';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText(SCALE_STRIP, VIEW_W / 2, 92);
  ctx.restore();

  // Circuit picker: cup tabs + four circuits of the chosen cup.
  const cupIndex = circuit.cupIndex;
  CUPS.forEach((cup, i) => {
    const x = 60 + i * 196;
    const active = i === cupIndex;
    ctx.save();
    ctx.fillStyle = active ? cup.color : 'rgba(10,13,26,0.85)';
    roundRect(ctx, x, 112, 184, 42, 11); ctx.fill();
    ctx.strokeStyle = cup.color; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = active ? '#0b0e18' : PALETTE.ink;
    ctx.font = '900 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(cup.name, x + 92, 140);
    ctx.restore();
    game.buttons.push({ x, y: 112, w: 184, h: 42, action: `cup:${i}` });
  });

  CIRCUITS.filter((c) => c.cupIndex === cupIndex).forEach((c, i) => {
    const x = 60 + i * 294;
    const active = c.index === sel.circuit;
    ctx.save();
    ctx.fillStyle = active ? 'rgba(34,211,238,0.28)' : 'rgba(10,13,26,0.85)';
    roundRect(ctx, x, 168, 282, 118, 14); ctx.fill();
    ctx.strokeStyle = active ? '#22d3ee' : 'rgba(148,163,184,0.4)';
    ctx.lineWidth = active ? 3.5 : 2; ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '900 23px system-ui, sans-serif';
    ctx.fillText(c.name, x + 18, 202);
    ctx.fillStyle = c.cup.color;
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(c.cup.blurb, x + 18, 226);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '700 14.5px system-ui, sans-serif';
    ctx.fillText(c.corners.map((corner) => corner.name).join(' \u00b7 '), x + 18, 252, 248);
    ctx.fillText(`Medals here: ${KARTS.filter((k) => game.collection.medals[medalIndex(c.index, k.index)] > 0).length}/36`, x + 18, 274);
    ctx.restore();
    game.buttons.push({ x, y: 168, w: 282, h: 118, action: `circuit:${c.index}` });
  });

  // Kart picker: all 36 paint chips, selected kart detailed below.
  ctx.save();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('36 KARTS — PICK YOUR PAINT', 60, 332);
  ctx.restore();
  KARTS.forEach((k, i) => {
    const col = i % 18;
    const row = Math.floor(i / 18);
    const x = 60 + col * 64;
    const y = 348 + row * 62;
    const active = k.index === sel.kart;
    ctx.save();
    ctx.fillStyle = active ? 'rgba(255,47,179,0.3)' : 'rgba(10,13,26,0.8)';
    roundRect(ctx, x, y, 56, 54, 10); ctx.fill();
    ctx.strokeStyle = active ? '#ff2fb3' : 'rgba(148,163,184,0.35)';
    ctx.lineWidth = active ? 3 : 1.5; ctx.stroke();
    ctx.translate(x + 28, y + 27);
    ctx.rotate(-Math.PI / 2);
    drawKartShape(ctx, k, 0, 0.72);
    ctx.restore();
    game.buttons.push({ x, y, w: 56, h: 54, action: `kart:${k.index}` });
  });

  // Selected kart card + difficulty row + start.
  ctx.save();
  ctx.fillStyle = 'rgba(10,13,26,0.88)';
  roundRect(ctx, 60, 486, 560, 150, 15); ctx.fill();
  ctx.strokeStyle = kart.body; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.save();
  ctx.translate(140, 552);
  ctx.rotate(-Math.PI / 2);
  drawKartShape(ctx, kart, Math.sin(time * 3) * 0.4, 1.5);
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(`#${kart.number} ${kart.name}`, 216, 526);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText(`Driver ${kart.driver} \u00b7 medal slot ${sel.circuit * 36 + sel.kart + 1} of 864`, 216, 550);
  kartStatBars(kart).forEach(([label, value], i) => {
    const bx = 216 + (i % 2) * 196;
    const by = 572 + Math.floor(i / 2) * 34;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.fillText(label, bx, by + 4);
    ctx.fillStyle = 'rgba(148,163,184,0.3)';
    roundRect(ctx, bx + 62, by - 8, 112, 11, 5); ctx.fill();
    ctx.fillStyle = kart.body;
    roundRect(ctx, bx + 62, by - 8, 112 * value, 11, 5); ctx.fill();
  });
  ctx.restore();

  DIFFICULTIES.forEach((d, i) => {
    const x = 652 + i * 196;
    const active = sel.difficulty === i;
    ctx.save();
    ctx.fillStyle = active ? d.color : 'rgba(10,13,26,0.85)';
    roundRect(ctx, x, 486, 184, 66, 13); ctx.fill();
    ctx.strokeStyle = d.color; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = active ? '#0b0e18' : PALETTE.ink;
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(d.name, x + 92, 516);
    ctx.font = '700 13.5px system-ui, sans-serif';
    ctx.fillText(d.tagline, x + 92, 538);
    ctx.restore();
    game.buttons.push({ x, y: 486, w: 184, h: 66, action: `difficulty:${i}` });
  });

  button(ctx, game, 652, 568, 372, 68, 'START RACE', 'start', { primary: true, fontSize: 27 });
  button(ctx, game, 1040, 568, 180, 68, 'BACK', 'title', { fontSize: 20 });
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(226,232,240,0.9)';
  ctx.font = '700 15.5px system-ui, sans-serif';
  ctx.fillText('3 laps \u00b7 8 karts \u00b7 lap 2 steals your steering \u00b7 every pairing lights its own medal', VIEW_W / 2, 684);
  ctx.restore();
}

// The medal wall: 24 rows (circuits) x 36 columns (karts) = 864 real slots.
export function drawCodex(ctx, game, time) {
  dim(ctx, 0.86);
  const lit = litMedalCount(game.collection);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText('THE 864 MEDAL WALL', VIEW_W / 2, 64);
  ctx.fillStyle = '#fde68a';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillText(`24 CIRCUITS \u00d7 36 KARTS = 864 SLOTS \u00b7 ${lit} LIT`, VIEW_W / 2, 98);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('Podium on a circuit in a kart to light its slot. Gold for 1st, silver for 2nd, bronze for 3rd.', VIEW_W / 2, 124);
  ctx.fillStyle = '#39ff9c';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText('Autopilot proof: every circuit proven winnable mirrored (24/24 laps, steering flipped the whole way)', VIEW_W / 2, 632);
  ctx.restore();

  const gridX = 178;
  const gridY = 146;
  const cellW = 23.5;
  const cellH = 17.5;
  const tierColor = ['rgba(51,65,85,0.55)', '#d97706', '#e2e8f0', '#fbbf24'];
  CIRCUITS.forEach((circuit, row) => {
    const y = gridY + row * cellH;
    ctx.save();
    ctx.fillStyle = circuit.cup.color;
    ctx.font = '800 12.5px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(circuit.name, gridX - 12, y + 13);
    ctx.restore();
    for (let col = 0; col < KARTS.length; col++) {
      const tier = game.collection.medals[medalIndex(row, col)];
      ctx.fillStyle = tierColor[tier];
      const x = gridX + col * cellW;
      ctx.beginPath();
      ctx.arc(x + cellW / 2, y + cellH / 2, tier > 0 ? 6.4 : 4.6, 0, Math.PI * 2);
      ctx.fill();
      if (tier === 3) {
        ctx.strokeStyle = 'rgba(253,230,138,0.9)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
  });

  // Feats column on the right.
  const fx = gridX + 36 * cellW + 26;
  ctx.save();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('18 FEATS', fx, gridY + 16);
  FEATS.forEach((feat, i) => {
    const y = gridY + 44 + i * 24.5;
    const done = game.collection.feats[i];
    ctx.fillStyle = done ? '#39ff9c' : 'rgba(148,163,184,0.75)';
    ctx.font = done ? '900 13.5px system-ui, sans-serif' : '700 13.5px system-ui, sans-serif';
    ctx.fillText(`${done ? '\u2605' : '\u2606'} ${feat.name}`, fx, y);
  });
  ctx.restore();

  button(ctx, game, VIEW_W / 2 - 300, 640, 280, 56, 'BACK', 'title', { fontSize: 21 });
  button(ctx, game, VIEW_W / 2 + 20, 640, 280, 56, 'RACE', 'select', { primary: true, fontSize: 21 });
}

export function drawResults(ctx, game, race, time) {
  dim(ctx, 0.55);
  const pos = race.finalPosition;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = pos === 1 ? '#fbbf24' : '#22d3ee';
  ctx.shadowBlur = 28;
  ctx.fillStyle = pos === 1 ? '#fde68a' : PALETTE.ink;
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.fillText(pos === 1 ? 'YOU CROSSED FIRST!' : `${ordinal(pos).toUpperCase()} PLACE`, VIEW_W / 2, 118);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#a5f3fc';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText(
    `${race.track.circuit.name} \u00b7 ${race.player.def.name} \u00b7 ${formatRaceTime(race.player.finishTime || race.raceTime)}`,
    VIEW_W / 2, 160,
  );
  ctx.fillStyle = '#ff2fb3';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillText(
    `Steering stolen ${race.stealCount}\u00d7 \u00b7 stolen back ${race.stealBackCount}\u00d7 \u00b7 ghost bumps ${race.ghostBumps}`,
    VIEW_W / 2, 196,
  );
  if (race.medalTier > 0) {
    const medalName = ['', 'BRONZE', 'SILVER', 'GOLD'][race.medalTier];
    ctx.fillStyle = ['#fff', '#f59e0b', '#e2e8f0', '#fbbf24'][race.medalTier];
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText(`\u2605 ${medalName} MEDAL LIT \u00b7 SLOT ${race.circuitIndex * 36 + race.kartIndex + 1} / 864 \u2605`, VIEW_W / 2, 240);
  }
  ctx.restore();

  // Final standings table.
  const order = race.standings();
  ctx.save();
  ctx.fillStyle = 'rgba(10,13,26,0.9)';
  roundRect(ctx, VIEW_W / 2 - 320, 262, 640, 44 + order.length * 36, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  order.forEach((kart, i) => {
    const y = 306 + i * 36;
    if (kart === race.player) {
      ctx.fillStyle = 'rgba(255,47,179,0.3)';
      roundRect(ctx, VIEW_W / 2 - 304, y - 25, 608, 33, 8);
      ctx.fill();
    }
    ctx.fillStyle = kart.def.body;
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 268, y - 8, 10, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = kart === race.player ? '900 21px system-ui, sans-serif' : '700 20px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${kart === race.player ? 'YOU' : kart.def.driver} \u00b7 ${kart.def.name}`, VIEW_W / 2 - 244, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText(kart.finished ? formatRaceTime(kart.finishTime) : `lap ${Math.min(kart.lap, race.laps)}`, VIEW_W / 2 + 284, y);
  });
  ctx.restore();

  const by = 262 + 44 + order.length * 36 + 18;
  button(ctx, game, VIEW_W / 2 - 470, by, 290, 58, 'RACE AGAIN', 'start', { primary: true, fontSize: 22 });
  button(ctx, game, VIEW_W / 2 - 150, by, 290, 58, 'MEDAL WALL', 'codex', { fontSize: 22 });
  button(ctx, game, VIEW_W / 2 + 170, by, 290, 58, 'TITLE', 'title', { fontSize: 22 });
}

export function drawPause(ctx, game) {
  dim(ctx, 0.6);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, 240);
  ctx.fillStyle = '#ff2fb3';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(game.race && game.race.mirrored ? 'Your steering is still stolen.' : 'Your steering is still yours. For now.', VIEW_W / 2, 286);
  ctx.restore();
  button(ctx, game, VIEW_W / 2 - 170, 330, 340, 60, 'RESUME (P)', 'resume', { primary: true, fontSize: 23 });
  button(ctx, game, VIEW_W / 2 - 170, 408, 340, 60, 'RESTART RACE', 'start', { fontSize: 23 });
  button(ctx, game, VIEW_W / 2 - 170, 486, 340, 60, 'QUIT TO TITLE', 'title', { fontSize: 23 });
}

export { GAME_NAME };
