/* Wave 2.0 — upgrades.js (port of sim.js card layer)
 * Level-up offers: eligibility, weighted 3-card roll, apply. Pure logic —
 * operates on a run state; emits via the callback the sim wires in. */

import { C } from './config.js';
import { makeRng } from './rng.js';

export function invItemIn(inv, key) {
  for (let i = 0; i < inv.length; i++) if (inv[i].key === key) return inv[i];
  return null;
}
export function lvlOfIn(inv, key) {
  const it = invItemIn(inv, key);
  return it ? it.level : 0;
}
export function countTypeIn(inv, type) {
  let n = 0;
  for (let i = 0; i < inv.length; i++) if (inv[i].type === type) n++;
  return n;
}

/* Cards a player can legally be offered right now.
 * extended=true is the 2.0 default: ext weapons, evo cards and curse cards
 * join the pool (old code gated them behind milestone solo runs). */
export function eligibleCards(state) {
  const inv = state.inventory;
  const out = [];
  const weaponCount = countTypeIn(inv, 'weapon');
  const passiveCount = countTypeIn(inv, 'passive');
  for (let i = 0; i < inv.length; i++) {
    const it = inv[i];
    const d0 = C.weaponByKey[it.key];
    if (it.level < C.MAX_LEVEL && !(d0 && d0.hidden)) {
      out.push({ key: it.key, type: it.type, level: it.level, isNew: false });
    }
  }
  if (weaponCount < 6) {
    for (let w = 0; w < C.WEAPONS.length; w++) {
      const wd = C.WEAPONS[w];
      if (wd.hidden || (wd.ext && !state.extended)) continue;
      if (!invItemIn(inv, wd.key)) out.push({ key: wd.key, type: 'weapon', level: 0, isNew: true });
    }
  }
  if (passiveCount < 6) {
    for (let q = 0; q < C.PASSIVES.length; q++) {
      if (!invItemIn(inv, C.PASSIVES[q].key)) {
        out.push({ key: C.PASSIVES[q].key, type: 'passive', level: 0, isNew: true });
      }
    }
  }
  /* Evolutions: maxed base weapon + catalyst owned -> evolve card. */
  if (state.extended && C.EVO) {
    for (const k in C.EVO) {
      const bit = invItemIn(inv, k);
      if (bit && bit.level >= C.MAX_LEVEL && invItemIn(inv, C.EVO[k].with) && !invItemIn(inv, C.EVO[k].to)) {
        out.push({ key: C.EVO[k].to, type: 'evolve', base: k, level: 0, isNew: true });
      }
    }
  }
  /* Curse cards: strength for a permanent debuff, 2 stacks max. */
  if (state.extended && C.CURSES) {
    for (const ck in C.CURSES) {
      const stacks = state.curses[ck] || 0;
      if (stacks < 2) out.push({ key: 'curse.' + ck, type: 'curse', level: stacks, isNew: true });
    }
  }
  return out;
}

/* Weighted pick: owned cards are likelier, so a build levels up instead of
 * collecting eight level-1 items. */
function pickWeighted(list, rng) {
  let total = 0;
  for (const c of list) total += c.weight;
  const r = rng.next() * total;
  let acc = 0;
  for (let i = 0; i < list.length; i++) {
    acc += list[i].weight;
    if (r <= acc) return list.splice(i, 1)[0];
  }
  return list.pop();
}

/* 3-card roll, deterministic per (seed, level, offerCount). */
export function rollOffers(state) {
  const rng = makeRng((state.seed * 7919 + state.level * 131 + state.offerCount * 17 + 5) >>> 0);
  const pool = eligibleCards(state);
  for (const c of pool) {
    c.weight = (c.isNew ? 1.1 : 3.0) + rng.next() * 0.4;
    if (c.type === 'evolve') c.weight = 6.0;
    else if (c.type === 'curse') c.weight = 0.55;
    else if (c.isNew && c.type === 'weapon' && state.runFav.indexOf(c.key) >= 0) c.weight = 2.2;
  }
  const weapons = [];
  const passives = [];
  for (const c of pool) (c.type === 'passive' ? passives : weapons).push(c);
  const picked = [];
  const firstW = rng.next() < 0.5;
  const a = firstW ? pickWeighted(weapons, rng) : pickWeighted(passives, rng);
  const b = firstW ? pickWeighted(passives, rng) : pickWeighted(weapons, rng);
  if (a) picked.push(a);
  if (b) picked.push(b);
  const rest = weapons.concat(passives);
  while (picked.length < 3 && rest.length) picked.push(pickWeighted(rest, rng));
  while (picked.length < 3) picked.push({ key: 'repair', type: 'util', level: 0, isNew: false });
  return picked;
}

/* Apply one offered card. Returns false when the pick was illegal
 * (maxed item, full slot). Caller owns the levelQueue bookkeeping. */
export function applyCard(state, card) {
  const inv = state.inventory;
  const tm = state.timers;
  const s = state.stats;
  if (card.key === 'repair') {
    const heal = Math.round(s.maxHp * 0.4);
    state.player.hp = Math.min(s.maxHp, state.player.hp + heal);
    return true;
  }
  if (card.type === 'curse') {
    const ck = card.key.slice(6);
    if (!C.CURSES || !C.CURSES[ck] || (state.curses[ck] || 0) >= 2) return false;
    state.curses[ck]++;
    state.recomputeStats(true);
    state.emit('upgradePick');
    return true;
  }
  /* evolution: transform the maxed base weapon (catalyst kept). */
  if (card.type === 'evolve') {
    const base = invItemIn(inv, card.base);
    const edef = C.weaponByKey[card.key];
    if (!base || base.level < C.MAX_LEVEL || !edef) return false;
    base.key = card.key;
    base.level = 1;
    base.evolved = true;
    tm[card.key] = 0;
    state.recomputeStats(true);
    state.emit('upgradePick');
    state.emit('evolve');
    return true;
  }
  let it = invItemIn(inv, card.key);
  if (it) {
    if (it.level >= C.MAX_LEVEL) return false;
    it.level++;
  } else {
    if (card.type === 'weapon' && countTypeIn(inv, 'weapon') >= 6) return false;
    if (card.type === 'passive' && countTypeIn(inv, 'passive') >= 6) return false;
    it = { key: card.key, type: card.type, level: 1 };
    inv.push(it);
  }
  /* featured/power-spike picks may grant extra levels in one card. */
  const sp = card.spike || 1;
  for (let es = 1; es < sp && it.level < C.MAX_LEVEL; es++) it.level++;
  state.recomputeStats(true);
  if (card.type === 'weapon') tm[card.key] = 0;
  state.emit('upgradePick');
  return true;
}
