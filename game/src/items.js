// Items: the comeback engine. Item boxes roll weighted by race position —
// leaders get shields and slicks, trailers get boosts, stars and the
// steering token that breaks the mirror curse.

import { ITEM_KINDS, dist2 } from './config.js';
import { spinKart } from './physics.js';

export function rollItem(position, racerCount, mirrored, rng) {
  const behind = racerCount <= 1 ? 0 : (position - 1) / (racerCount - 1);
  const weights = {
    token: mirrored ? 34 : 6,
    boost: 18 + behind * 26,
    shield: 20 - behind * 8,
    slick: 16 - behind * 4,
    star: 3 + behind * 15,
  };
  let total = 0;
  for (const key of Object.keys(weights)) total += weights[key];
  let roll = rng.next() * total;
  for (const [key, weight] of Object.entries(weights)) {
    roll -= weight;
    if (roll <= 0) return key;
  }
  return 'boost';
}

export function itemLabel(kind) {
  return ITEM_KINDS[kind] ? ITEM_KINDS[kind].name : '';
}

// Apply a used item. Returns an event string the race logic turns into
// banners, sounds and feat unlocks.
export function useItem(kart, race) {
  const kind = kart.item;
  if (!kind) return null;
  kart.item = null;
  kart.itemCooldown = 0.4;
  switch (kind) {
    case 'token':
      return race.stealBack(kart, 'token') ? 'token-stealback' : 'token-banked';
    case 'boost':
      kart.boostTimer = Math.max(kart.boostTimer, 1.6);
      return 'boost';
    case 'shield':
      kart.shieldTimer = 8;
      return 'shield';
    case 'star':
      kart.starTimer = 6;
      kart.boostTimer = Math.max(kart.boostTimer, 1.2);
      return 'star';
    case 'slick': {
      const behindX = kart.x - Math.cos(kart.angle) * 46;
      const behindY = kart.y - Math.sin(kart.angle) * 46;
      race.droppedSlicks.push({
        x: behindX, y: behindY, radius: 26, owner: kart, armTimer: 0.8, life: 24,
      });
      return 'slick';
    }
    default:
      return null;
  }
}

export function updateDroppedSlicks(race, dt) {
  for (const slick of race.droppedSlicks) {
    slick.life -= dt;
    if (slick.armTimer > 0) slick.armTimer -= dt;
  }
  race.droppedSlicks = race.droppedSlicks.filter((s) => s.life > 0);
  for (const kart of race.karts) {
    if (kart.finished || kart.airTimer > 0) continue;
    for (const slick of race.droppedSlicks) {
      if (slick.armTimer > 0 && slick.owner === kart) continue;
      if (dist2(kart.x, kart.y, slick.x, slick.y) < slick.radius * slick.radius) {
        if (spinKart(kart, kart.isPlayer ? 1 : -1)) {
          race.onKartSpun(kart, 'slick');
          slick.life = 0;
        } else if (kart.shieldTimer > 0) {
          race.onShieldBlock(kart);
          slick.life = 0;
        }
      }
    }
  }
  race.droppedSlicks = race.droppedSlicks.filter((s) => s.life > 0);
}

export function collectItemBoxes(race, dt) {
  for (const box of race.itemBoxes) {
    if (box.respawn > 0) { box.respawn -= dt; continue; }
    box.spin += dt * 2.4;
    for (const kart of race.karts) {
      if (kart.item || kart.finished) continue;
      if (dist2(kart.x, kart.y, box.x, box.y) < (box.radius + 20) ** 2) {
        const position = race.positionOf(kart);
        kart.item = rollItem(position, race.karts.length, kart.isPlayer && race.mirrored, race.rng);
        box.respawn = 6;
        if (kart.isPlayer) race.onPlayerItem(kart.item);
        break;
      }
    }
  }
}
