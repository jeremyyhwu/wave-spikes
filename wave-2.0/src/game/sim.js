/* Wave 2.0 — sim.js (port of wave-survivor-patch/src/sim.js core loop)
 * Pure-logic run state + fixed-step update. No DOM, no canvas, no audio.
 * The render layer reads `state` (and `hudSnapshot`) — it never writes here.
 *
 * Cut vs 1.x (see docs/PORT-MAP.md): co-op, milestone, forms, daily mutators,
 * first-run grace, codex, meta persistence, spatial hash (linear scans —
 * enemy cap is 120, swe2f can re-add a grid if frame time demands it). */

import { C } from './config.js';
import { makeRng } from './rng.js';
import * as Waves from './waves.js';
import { invItemIn, lvlOfIn, countTypeIn, rollOffers, applyCard } from './upgrades.js';

const TAU = Math.PI * 2;
const P = C.PLAYER;

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }

export function createSim(opts) {
  opts = opts || {};
  const listeners = {};
  const state = {
    mode: 'idle',          // idle | play | upgrade | dead | win
    time: 0,
    wave: 1, waveT: 0, wavePlanIdx: 0,
    seed: 0, code: '', schedule: null,
    level: 1, xp: 0, xpNeed: C.XP_NEED(1), gold: 0, kills: 0,
    offers: [], offerCount: 0, levelQueue: 0,
    invincible: false,
    boss: null, bossWarning: 0, bossType: '', bossSpawnAt: 0, bossSpawned: false, pendingBoss: false,
    shake: 0, hitFlash: 0,
    started: false, endgame: false, result: null,
    player: { x: 0, y: 0, vx: 0, vy: 0, hp: 0, invuln: 0, faceX: 0, faceY: -1, moving: 0 },
    stats: null, inventory: [], timers: {}, dmgDealt: {},
    input: { x: 0, y: 0 },
    enemies: [], ebullets: [], pbullets: [], gems: [], coins: [],
    bolts: [], rings: [], minions: [],
    floaters: [],          // damage numbers for the renderer
    particles: [],
    orbitAngle: 0, haloTick: 0,
    extended: opts.extended !== false,
    diff: opts.diff === 'hard' ? 'hard' : 'normal',
    curses: { glass: 0, hunger: 0 },
    runFav: [],
    victory: false, endless: 0, bossKills: 0,
    /* attached by sim for upgrades.js callbacks */
    emit: null, recomputeStats: null
  };
  let runRng = makeRng(1);
  let meta = { hp: 0, speed: 0, magnet: 0 };
  let slotSeq = 0;

  function emit(name) {
    const fns = listeners[name];
    if (fns) for (const f of fns) f(state);
  }
  state.emit = emit;

  const hardMode = () => state.diff === 'hard';
  const tierMul = (kind, wave) => (hardMode() && C.DIFF.hard[kind]) ? C.DIFF.hard[kind](wave) : 1;
  const rampMul = () => state.time <= C.RAMP.at ? 1 : Math.min(1 + C.RAMP.cap, 1 + ((state.time - C.RAMP.at) / 60) * C.RAMP.perMin);

  let endlessDefCache = {};
  function waveDefAt(w) {
    if (w <= C.WAVES) return state.schedule.waves[w - 1];
    if (!endlessDefCache[w]) endlessDefCache[w] = Waves.endlessWave(state.seed, w);
    return endlessDefCache[w];
  }

  /* ── player stats ─────────────────────────────────────────────────── */
  function recomputeStats(keepHp) {
    const inv = state.inventory;
    let maxHp = P.hp + lvlOfIn(inv, 'vigor') * 22 + meta.hp;
    if (state.curses.glass > 0) maxHp = Math.round(maxHp * Math.pow(C.CURSES.glass.maxHpMul, state.curses.glass));
    const oldMax = state.stats ? state.stats.maxHp : maxHp;
    state.stats = {
      maxHp,
      speed: P.speed * (1 + lvlOfIn(inv, 'swift') * 0.08) * (1 + meta.speed),
      cdMul: Math.max(0.5, 1 - lvlOfIn(inv, 'haste') * 0.07),
      magnet: P.magnet * (1 + lvlOfIn(inv, 'magnet') * 0.28) * (1 + meta.magnet),
      pickup: P.pickup,
      crit: C.CRIT_BASE + lvlOfIn(inv, 'focus') * 0.06,
      critMult: C.CRIT_MULT + lvlOfIn(inv, 'focus') * 0.20,
      armor: lvlOfIn(inv, 'armor') * 3,
      regen: lvlOfIn(inv, 'regen') * 0.6,
      invuln: P.invuln
    };
    const p = state.player;
    if (keepHp && maxHp > oldMax) p.hp += maxHp - oldMax;
    if (p.hp > maxHp) p.hp = maxHp;
    return state.stats;
  }
  state.recomputeStats = recomputeStats;

  /* ── waves ────────────────────────────────────────────────────────── */
  function beginWave(w) {
    state.wave = w;
    state.waveT = 0;
    state.wavePlanIdx = 0;
    state.bossSpawned = false;
    state.pendingBoss = false;
    state.endgame = false;
    const def = waveDefAt(w);
    if (def.boss) {
      state.bossWarning = 2.4;
      state.bossType = def.boss;
      state.bossSpawnAt = 2.4;
      state.pendingBoss = true;
      emit('bossWarn');
    }
    emit('waveStart');
  }

  function updateWave(dt) {
    const def = waveDefAt(state.wave);
    state.waveT += dt;
    if (state.pendingBoss && state.bossSpawnAt != null) {
      state.bossSpawnAt -= dt;
      if (state.bossSpawnAt <= 0) spawnBoss(state.bossType);
    }
    while (state.wavePlanIdx < def.plan.length && def.plan[state.wavePlanIdx].t <= state.waveT) {
      const entry = def.plan[state.wavePlanIdx++];
      const cm = tierMul('count', state.wave) * rampMul();
      let etype = entry.type;
      const eliteP = hardMode() ? C.DIFF.hard.eliteP(state.wave) : 0;
      if (eliteP > 0 && (etype === 'chaser' || etype === 'runner') && runRng.next() < eliteP) etype = 'elite';
      const anchor = state.player;
      for (let extra = 0; extra < Math.ceil(cm - 1) + 1; extra++) {
        if (extra > 0 && !(extra <= Math.floor(cm - 1) || runRng.next() < (cm - 1) % 1)) break;
        const spot = arenaSpot(anchor.x, anchor.y, C.SPAWN.min, C.SPAWN.max);
        spawnEnemy(etype, spot.x, spot.y, def);
      }
    }
    if (state.waveT >= def.duration) {
      if (state.wave >= C.WAVES && !state.endless) {
        state.endgame = true;
        if (!state.boss) win();
        return;
      }
      emit('waveClear');
      beginWave(state.wave + 1);
      emit('wave');
    }
  }

  /* ── spawns ───────────────────────────────────────────────────────── */
  function arenaSpot(x, y, minR, maxR) {
    for (let i = 0; i < 10; i++) {
      const a = runRng.next() * TAU;
      const d = runRng.range(minR, maxR);
      const px = clamp(x + Math.cos(a) * d, 60, C.ARENA.w - 60);
      const py = clamp(y + Math.sin(a) * d, 60, C.ARENA.h - 60);
      if (dist2(px, py, x, y) > 240 * 240) return { x: px, y: py };
    }
    return { x: clamp(x + 420, 60, C.ARENA.w - 60), y: clamp(y, 60, C.ARENA.h - 60) };
  }

  function spawnEnemy(type, x, y, waveDef) {
    if (state.enemies.length >= C.POOLS.enemies) return null;
    const def = C.ENEMIES[type];
    const hpMul = waveDef ? waveDef.hpMul : 1;
    const spMul = waveDef ? waveDef.speedMul : 1;
    const e = {
      id: ++slotSeq, kind: type, x, y, vx: 0, vy: 0,
      hp: 0, maxHp: 0,
      r: def.r,
      speed: def.speed * spMul * tierMul('speed', state.wave),
      dmg: Math.round(def.dmg * tierMul('dmg', state.wave) * 10) / 10,
      xp: def.xp, goldChance: def.gold, gold: 1,
      boss: false, bossKind: '',
      flash: 0, stun: 0, kx: 0, ky: 0,
      t: runRng.next() * 6,
      fireT: 1.0 + runRng.next() * 1.2,
      orbitCd: 0, phase: 0, aimT: 0,
      color: def.color, dead: false
    };
    e.hp = e.maxHp = Math.round(def.hp * hpMul * tierMul('hp', state.wave));
    state.enemies.push(e);
    return e;
  }

  function spawnBoss(kind) {
    const def = C.BOSSES[kind] || C.BOSSES.warden;
    if (state.enemies.length >= C.POOLS.enemies) { state.pendingBoss = false; return null; }
    const wave = state.wave;
    const first = wave === 5 && C.FIRST_BOSS;
    const hp = Math.round(def.baseHp * (1 + 0.1 * wave) * (first ? C.FIRST_BOSS.hpMul : 1) * tierMul('boss', wave));
    const spot = arenaSpot(state.player.x, state.player.y, 300, 340);
    const e = {
      id: ++slotSeq, kind: 'boss', bossKind: kind,
      x: spot.x, y: spot.y, vx: 0, vy: 0,
      hp, maxHp: hp, r: def.r,
      speed: def.speed,
      dmg: Math.round(def.dmg * (first ? C.FIRST_BOSS.dmgMul : 1) * tierMul('dmg', wave) * 10) / 10,
      xp: 25, goldChance: 1, gold: 2,
      boss: true, flash: 0, stun: 0, kx: 0, ky: 0, t: 0,
      fireT: 1.4, orbitCd: 0, phase: 0, aimT: 0,
      wind: 0, windPending: false,
      color: def.color, dead: false
    };
    state.enemies.push(e);
    state.boss = e;
    state.pendingBoss = false;
    state.bossSpawned = true;
    state.shake = Math.max(state.shake, 9);
    emit('boss');
    return e;
  }

  function spawnEnemyBullet(x, y, vx, vy, dmg, r) {
    if (state.ebullets.length >= C.POOLS.ebullets) return null;
    const b = { x, y, vx, vy, r: r || C.EBULLET.r, dmg: dmg || C.EBULLET.dmg, life: C.EBULLET.life, t: 0 };
    state.ebullets.push(b);
    return b;
  }

  function ringBurst(x, y, count, speed, dmg, offset) {
    for (let i = 0; i < count; i++) {
      const a = offset + (i / count) * TAU;
      spawnEnemyBullet(x, y, Math.cos(a) * speed, Math.sin(a) * speed, dmg, C.BOSS_BULLET.r);
    }
  }

  function aimedFan(x, y, tx, ty, count, spread, speed, dmg) {
    const a = Math.atan2(ty - y, tx - x);
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - (count - 1) / 2) * spread;
      spawnEnemyBullet(x, y, Math.cos(a + off) * speed, Math.sin(a + off) * speed, dmg, C.BOSS_BULLET.r);
    }
  }

  function spawnGem(x, y, v) {
    if (state.gems.length >= C.POOLS.gems) { state.gems[0].v += v; return; }
    state.gems.push({
      x: x + runRng.range(-6, 6), y: y + runRng.range(-6, 6),
      v, t: runRng.next() * 6, tier: v >= 7 ? 3 : v >= 3 ? 2 : 1, mag: false
    });
  }
  function spawnCoin(x, y, v) {
    if (state.coins.length >= C.POOLS.coins) { state.gold += v; return; }
    state.coins.push({ x: x + runRng.range(-7, 7), y: y + runRng.range(-7, 7), v, t: runRng.next() * 6, mag: false });
  }
  function addFloater(x, y, text, color, size, crit) {
    if (state.floaters.length >= C.POOLS.floaters) state.floaters.shift();
    state.floaters.push({ x, y, vy: -34, text: String(text), color, size: size || 13, life: 0.8, max: 0.8, crit: !!crit });
  }
  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      if (state.particles.length >= C.POOLS.particles) break;
      const a = runRng.next() * TAU, sp = speed * (0.4 + runRng.next() * 0.8);
      state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 2, color, life: 0.5, max: 0.5, drag: 0.9 });
    }
  }

  /* ── damage / death ───────────────────────────────────────────────── */
  function damageEnemy(e, base, weaponKey, noCrit) {
    if (e.dead) return 0;
    const s = state.stats;
    const crit = !noCrit && runRng.next() < s.crit;
    let amount = base * (crit ? s.critMult : 1);
    amount *= 1 + (C.CURSES.glass.dmgMul - 1) * (state.curses.glass || 0);
    if (amount < 0.5) amount = 0.5;
    e.hp -= amount;
    e.flash = 0.1;
    if (weaponKey) state.dmgDealt[weaponKey] = (state.dmgDealt[weaponKey] || 0) + amount;
    addFloater(e.x, e.y - e.r - 4, Math.round(amount), crit ? '#ffd76b' : '#eaf6ff', crit ? 15 : 11, crit);
    burst(e.x, e.y, crit ? '#ffd76b' : '#ffd9df', crit ? 3 : 2, 90);
    emit('hit');
    if (e.hp <= 0) killEnemy(e, weaponKey);
    return amount;
  }

  function killEnemy(e, weaponKey) {
    if (e.dead) return;
    e.dead = true;
    state.kills++;
    if (e.boss) state.bossKills++;
    burst(e.x, e.y, e.color, e.boss ? 26 : 6, e.boss ? 260 : 140);
    if (e.boss) {
      state.shake = Math.max(state.shake, 14);
      state.boss = null;
      state.gold += 25;
      for (let c = 0; c < 10; c++) spawnCoin(e.x + runRng.range(-40, 40), e.y + runRng.range(-40, 40), 2);
      addFloater(e.x, e.y - 30, '+25', '#ffd76b', 18);
      emit('bossDown');
    } else if (runRng.next() < e.goldChance) {
      spawnCoin(e.x, e.y, 1);
    }
    spawnGem(e.x, e.y, e.xp);
    if (e.boss && e.bossKind === 'overlord' && state.wave >= C.WAVES) {
      if (hardMode() && !state.endless) enterEndless();
      else win();
    }
  }

  function hurtPlayer(dmg, source) {
    if (state.mode !== 'play' || state.invincible) return false;
    const p = state.player;
    if (p.invuln > 0) return false;
    const s = state.stats;
    const mercyFn = hardMode() ? C.WAVE_DMG_MUL_HARD : C.WAVE_DMG_MUL;
    const waveMul = mercyFn(state.wave);
    let taken = dmg * waveMul * (1 - s.armor / (s.armor + 40));
    taken = Math.max(1, Math.round(taken * 10) / 10);
    p.hp -= taken;
    p.invuln = P.invuln;
    state.hitFlash = 0.36;
    state.shake = Math.max(state.shake, 7);
    /* knock the immediate swarm back so one contact cannot chain-stun */
    for (const he of state.enemies) {
      const hdx = he.x - p.x, hdy = he.y - p.y;
      const hd = Math.sqrt(hdx * hdx + hdy * hdy);
      if (hd < 96 && hd > 0.01) { he.kx += (hdx / hd) * 170; he.ky += (hdy / hd) * 170; }
    }
    addFloater(p.x, p.y - 24, '-' + Math.round(taken), '#ff6f7d', 14);
    emit('hurt');
    if (p.hp <= 0) { p.hp = 0; die(source || 'hit'); return true; }
    return false;
  }

  function die(source) {
    state.mode = 'dead';
    state.result = buildResult(state.victory || false, source);
    state.shake = Math.max(state.shake, 12);
    emit('die');
  }
  function win() {
    if (state.mode === 'win' || state.mode === 'dead') return;
    state.mode = 'win';
    state.victory = true;
    state.endgame = true;
    state.result = buildResult(true, 'boss');
    emit('win');
  }
  function enterEndless() {
    if (state.victory) return;
    state.victory = true;
    state.endless = 1;
    state.result = buildResult(true, 'boss');
    emit('win');
    emit('endless');
    beginWave(state.wave + 1);
  }

  function buildResult(victory, source) {
    let topWeapon = null, topDmg = -1;
    const weaponNames = [], passives = [];
    for (const it of state.inventory) {
      if (it.type === 'weapon') {
        weaponNames.push(it.key);
        const d = state.dmgDealt[it.key] || 0;
        if (d > topDmg) { topDmg = d; topWeapon = it; }
      } else if (it.type === 'passive') passives.push(it);
    }
    const r = {
      victory, source: source || '',
      time: state.time, kills: state.kills, level: state.level, gold: state.gold,
      bossKills: state.bossKills,
      topWeapon: topWeapon ? { key: topWeapon.key, level: topWeapon.level } : null,
      weapons: weaponNames,
      inventory: state.inventory.map((it) => ({ key: it.key, type: it.type, level: it.level, evolved: !!it.evolved })),
      dmgDealt: Object.assign({}, state.dmgDealt),
      code: state.code, seed: state.seed
    };
    r.score = C.SCORE(r);
    return r;
  }

  /* ── xp / level-ups ───────────────────────────────────────────────── */
  function gainXp(n) {
    if (state.curses.hunger > 0) n *= 1 + (C.CURSES.hunger.xpMul - 1) * state.curses.hunger;
    if (state.level >= C.XP_LEVEL_CAP) { state.gold += Math.floor(n / 8); return; }
    state.xp += n;
    while (state.level < C.XP_LEVEL_CAP && state.xp >= state.xpNeed) {
      state.xp -= state.xpNeed;
      state.level++;
      state.xpNeed = C.XP_NEED(state.level);
      state.levelQueue++;
      const lmax = state.stats.maxHp;
      state.player.hp = Math.min(lmax, state.player.hp + Math.round(lmax * 0.06));
      emit('levelUp');
    }
    if (state.level >= C.XP_LEVEL_CAP) { state.gold += Math.floor(state.xp / 8); state.xp = 0; }
    if (state.levelQueue > 0 && state.mode === 'play') openUpgrade();
  }

  function openUpgrade() {
    state.offers = rollOffers(state);
    state.offerCount++;
    state.mode = 'upgrade';
    emit('upgradeOpen');
  }

  function chooseUpgrade(index) {
    if (state.mode !== 'upgrade' || !state.offers.length) return { ok: false, reason: 'not-upgrading' };
    if (!(index >= 0 && index < state.offers.length)) return { ok: false, reason: 'bad-index' };
    const card = state.offers[index];
    const ok = applyCard(state, card);
    if (!ok) return { ok: false, reason: 'maxed' };
    state.offers = [];
    state.levelQueue = Math.max(0, state.levelQueue - 1);
    if (state.levelQueue > 0) openUpgrade();
    else state.mode = 'play';
    return { ok: true, card: { key: card.key, type: card.type, level: lvlOfIn(state.inventory, card.key) } };
  }

  /* ── queries (linear scan — enemy cap is 120) ─────────────────────── */
  function eachEnemy(x, y, r, fn) {
    for (const e of state.enemies) {
      if (e.dead) continue;
      const rr = r + e.r;
      if (dist2(x, y, e.x, e.y) <= rr * rr) fn(e);
    }
  }
  function nearestEnemy(x, y, maxR, exclude) {
    let best = null, bd = (maxR || 1e9) * (maxR || 1e9);
    for (const e of state.enemies) {
      if (e.dead) continue;
      if (exclude && (e === exclude || exclude.id === e.id)) continue;
      const d = dist2(x, y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  /* ── weapons ──────────────────────────────────────────────────────── */
  function spawnKnife(target, st, pl, key) {
    const a = Math.atan2(target.y - pl.y, target.x - pl.x);
    const count = st.count;
    const spread = st.fan || 0.13;
    const waves = st.back ? 2 : 1;
    for (let wv = 0; wv < waves; wv++) {
      const a0 = a + wv * Math.PI;
      for (let i = 0; i < count; i++) {
        if (state.pbullets.length >= C.POOLS.pbullets) return;
        const off = count === 1 ? 0 : (i - (count - 1) / 2) * spread;
        state.pbullets.push({
          kind: 'knife', weapon: key || 'knife',
          x: pl.x + Math.cos(a0 + off) * 18, y: pl.y + Math.sin(a0 + off) * 18,
          vx: Math.cos(a0 + off) * st.speed, vy: Math.sin(a0 + off) * st.speed,
          r: 6, dmg: st.dmg, pierce: st.pierce, life: 0.62, t: 0,
          hitIds: [], spin: a0
        });
      }
    }
    emit('knife');
  }

  function spawnBoom(target, st, pl) {
    const a = Math.atan2(target.y - pl.y, target.x - pl.x);
    for (let i = 0; i < st.count; i++) {
      if (state.pbullets.length >= C.POOLS.pbullets) return;
      const off = st.count === 1 ? 0 : (i - (st.count - 1) / 2) * 0.45;
      state.pbullets.push({
        kind: 'boom', weapon: 'boomer',
        x: pl.x, y: pl.y,
        vx: Math.cos(a + off) * st.speed, vy: Math.sin(a + off) * st.speed,
        r: 9, dmg: st.dmg, speed: st.speed, range: st.range,
        pierce: 999, life: 4, t: 0, dist: 0, phase: 'out', spin: 0,
        rehit: st.rehit || 0.6, hitIds: []
      });
    }
    emit('boom');
  }

  function spawnFire(target, st, pl, key) {
    const a = Math.atan2(target.y - pl.y, target.x - pl.x);
    if (state.pbullets.length >= C.POOLS.pbullets) return;
    state.pbullets.push({
      kind: 'fire', weapon: key || 'fire',
      x: pl.x, y: pl.y, tx: target.x, ty: target.y,
      vx: Math.cos(a) * 300, vy: Math.sin(a) * 300,
      r: 10, dmg: st.dmg, blast: st.blast, flight: st.flight,
      life: st.flight, t: 0, pierce: 0, hitIds: []
    });
    emit('fire');
  }

  function spawnFireVolley(st, pl, key) {
    const n = st.count || 1;
    if (n <= 1) {
      const t0 = nearestEnemy(pl.x, pl.y, C.ENGAGE_R + 60, null);
      if (t0) spawnFire(t0, st, pl, key);
      return;
    }
    const list = [];
    for (const e of state.enemies) {
      if (e.dead) continue;
      const d = dist2(pl.x, pl.y, e.x, e.y);
      if (d > (C.ENGAGE_R + 160) * (C.ENGAGE_R + 160)) continue;
      list.push({ e, d });
    }
    if (!list.length) return;
    list.sort((a, b) => a.d - b.d);
    for (let k = 0; k < n; k++) spawnFire(list[k % list.length].e, st, pl, key);
  }

  function fireBolt(st, pl, key) {
    const from = { x: pl.x, y: pl.y };
    const hit = [];
    let cur = nearestEnemy(from.x, from.y, st.range, null);
    let segs = 0;
    while (cur && segs < st.chains) {
      damageEnemy(cur, st.dmg, key || 'bolt', false);
      state.bolts.push({ x1: from.x, y1: from.y, x2: cur.x, y2: cur.y, life: 0.22, max: 0.22 });
      if (st.nova) {  /* boltX: every chain node detonates a thunder burst */
        const nn = st.nova, nr = st.novaR || 70;
        eachEnemy(cur.x, cur.y, nr, (o) => {
          if (o === cur || o.dead) return;
          damageEnemy(o, nn, key || 'bolt', true);
        });
      }
      from.x = cur.x; from.y = cur.y;
      hit.push(cur.id);
      segs++;
      let next = null, best = st.jump * st.jump;
      for (const e of state.enemies) {
        if (e.dead) continue;
        if (hit.indexOf(e.id) >= 0) continue;
        const d = dist2(from.x, from.y, e.x, e.y);
        if (d < best) { best = d; next = e; }
      }
      cur = next;
    }
    if (segs > 0) emit('bolt');
  }

  function spawnMissiles(st, pl, key) {
    const n = st.count;
    const a0 = runRng.next() * TAU;
    for (let i = 0; i < n; i++) {
      if (state.pbullets.length >= C.POOLS.pbullets) return;
      const a = a0 + (i / n) * TAU;
      state.pbullets.push({
        kind: 'missile', weapon: key || 'missile',
        x: pl.x + Math.cos(a) * 16, y: pl.y + Math.sin(a) * 16,
        vx: Math.cos(a) * st.speed * 0.55, vy: Math.sin(a) * st.speed * 0.55,
        r: 7, dmg: st.dmg, blast: st.blast, speed: st.speed,
        life: 2.6, t: 0, pierce: 0, spin: a, hitIds: []
      });
    }
    emit('missile');
  }

  function fireNova(st, pl, key) {
    const R = st.radius;
    eachEnemy(pl.x, pl.y, R, (e) => {
      damageEnemy(e, st.dmg, key || 'nova', false);
      const a = Math.atan2(e.y - pl.y, e.x - pl.x);
      e.kx += Math.cos(a) * st.push;
      e.ky += Math.sin(a) * st.push;
      if (st.freeze) e.stun = Math.max(e.stun, st.freeze);
    });
    state.rings.push({ x: pl.x, y: pl.y, r: 14, r1: R, life: 0.42, max: 0.42, color: '#9fe0ff' });
    emit('nova');
  }

  function fireBeam(st, pl, target, key, color) {
    const a = Math.atan2(target.y - pl.y, target.x - pl.x);
    const shots = st.back ? 2 : 1;
    for (let s = 0; s < shots; s++) {
      const ang = a + s * Math.PI;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      for (const e of state.enemies) {
        if (e.dead) continue;
        const rx = e.x - pl.x, ry = e.y - pl.y;
        const proj = rx * ca + ry * sa;
        if (proj < -e.r || proj > st.len + e.r) continue;
        const perp = Math.abs(rx * sa - ry * ca);
        if (perp > st.width / 2 + e.r) continue;
        damageEnemy(e, st.dmg, key || 'beam', false);
      }
      state.bolts.push({ x1: pl.x, y1: pl.y, x2: pl.x + ca * st.len, y2: pl.y + sa * st.len, life: 0.3, max: 0.3, w: st.width, col: color || '#ffe98a' });
    }
    state.shake = Math.max(state.shake, 3);
    emit('beam');
  }

  function haloPulse(st, pl, key) {
    eachEnemy(pl.x, pl.y, st.radius, (e) => {
      damageEnemy(e, st.dmg, key || 'halo', false);
      if (st.slow) e.stun = Math.max(e.stun, 0.3);
    });
  }

  function orbitTick(it, st, pl) {
    const n = st.blades;
    const base = state.orbitAngle;
    for (let b = 0; b < n; b++) {
      const a = base + (b / n) * TAU;
      const bx = pl.x + Math.cos(a) * st.radius;
      const by = pl.y + Math.sin(a) * st.radius;
      for (const e of state.enemies) {
        if (e.dead || e.orbitCd > 0) continue;
        const rr = 17 + e.r;
        if (dist2(bx, by, e.x, e.y) <= rr * rr) {
          e.orbitCd = st.hit;
          damageEnemy(e, st.dmg, it.key, false);
          if (st.push) {
            const oa = Math.atan2(e.y - pl.y, e.x - pl.x);
            e.kx += Math.cos(oa) * st.push;
            e.ky += Math.sin(oa) * st.push;
          }
        }
      }
    }
  }

  function fireWeapon(it, st, pl) {
    const key = it.key;
    const def = C.weaponByKey[key];
    const kind = def ? def.kind : '';
    const target = nearestEnemy(pl.x, pl.y, C.ENGAGE_R, null);
    if (kind === 'nova') {
      if (!nearestEnemy(pl.x, pl.y, st.radius + 60, null)) return false;
      fireNova(st, pl, key);
      return true;
    }
    if (kind === 'beam') {
      if (!target) return false;
      fireBeam(st, pl, target, key, def.color);
      return true;
    }
    if (kind === 'missile') {
      if (!target) return false;
      spawnMissiles(st, pl, key);
      return true;
    }
    if (!target) return false;
    if (kind === 'projectile') spawnKnife(target, st, pl, key);
    else if (kind === 'chain') fireBolt(st, pl, key);
    else if (kind === 'boomerang') spawnBoom(target, st, pl);
    else if (kind === 'aoe') spawnFireVolley(st, pl, key);
    return true;
  }

  function updateWeapons(dt) {
    state.orbitAngle += dt * 2.4;
    const pl = state.player;
    const inv = state.inventory, tm = state.timers, ps = state.stats;
    for (const it of inv) {
      if (it.type !== 'weapon') continue;
      const def = C.weaponByKey[it.key];
      if (!def) continue;
      const st = def.levels[Math.min(it.level, def.levels.length) - 1];
      let cd = (tm[it.key] || 0) - dt;
      if (def.kind === 'aura') {
        if (cd <= 0) { haloPulse(st, pl, it.key); cd = st.cd; }
      } else if (def.kind === 'orbit') {
        orbitTick(it, st, pl);
        cd = 0;
      } else if (def.kind === 'summon') {
        cd = 0;  /* wolves maintained by updateMinions */
      } else if (cd <= 0) {
        const ok = fireWeapon(it, st, pl);
        cd = ok ? st.cd * ps.cdMul : 0.12;
      }
      tm[it.key] = cd;
    }
  }

  function updateMinions(dt) {
    const pl = state.player;
    const ms = state.minions;
    let want = 0, sdmg = 0, sspd = 330, sbite = 0.5;
    const it = invItemIn(state.inventory, 'summon') || invItemIn(state.inventory, 'summonX');
    if (it) {
      const def = C.weaponByKey[it.key];
      const st = def.levels[Math.min(it.level, def.levels.length) - 1];
      want = st.count; sdmg = st.dmg; sspd = st.speed; sbite = st.bite;
    }
    while (ms.length > want) ms.pop();
    while (ms.length < want) ms.push({ x: pl.x, y: pl.y, vx: 0, vy: 0, t: runRng.next() * 6, hitT: 0 });
    for (let k = 0; k < ms.length; k++) {
      const w = ms[k];
      w.t += dt;
      if (w.hitT > 0) w.hitT -= dt;
      const tgt = nearestEnemy(w.x, w.y, 780, null);
      let tx, ty;
      if (tgt) { tx = tgt.x; ty = tgt.y; }
      else { const oa = w.t * 1.7 + k * 2.1; tx = pl.x + Math.cos(oa) * 46; ty = pl.y + Math.sin(oa) * 46; }
      const dx = tx - w.x, dy = ty - w.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const sp2 = tgt ? sspd : sspd * 0.85;
      if (d > 12) { w.x += (dx / d) * sp2 * dt; w.y += (dy / d) * sp2 * dt; w.vx = dx / d; w.vy = dy / d; }
      if (tgt && w.hitT <= 0) {
        const rr = tgt.r + 13;
        if (dist2(w.x, w.y, tgt.x, tgt.y) <= rr * rr) {
          w.hitT = sbite;
          damageEnemy(tgt, sdmg, it ? it.key : 'summon', false);
        }
      }
    }
  }

  /* ── projectiles ──────────────────────────────────────────────────── */
  function hitProjectileEnemies(b, pierceAll) {
    let hitSomething = false;
    for (const e of state.enemies) {
      if (e.dead) continue;
      const rr = b.r + e.r;
      if (dist2(b.x, b.y, e.x, e.y) > rr * rr) continue;
      if (b.kind === 'boom') {
        let recent = false;
        for (const h of b.hitIds) { if (h.id === e.id && b.t - h.t < (b.rehit || 0.6)) { recent = true; break; } }
        if (recent) continue;
        b.hitIds.push({ id: e.id, t: b.t });
        damageEnemy(e, b.dmg, b.weapon, false);
        hitSomething = true;
        continue;
      }
      if (b.hitIds.indexOf(e.id) >= 0) continue;
      b.hitIds.push(e.id);
      damageEnemy(e, b.dmg, b.weapon, false);
      hitSomething = true;
      if (!pierceAll) {
        b.pierce--;
        if (b.pierce < 0) { b.gone = true; return true; }
      }
    }
    return hitSomething;
  }

  function explodeFire(b) {
    eachEnemy(b.x, b.y, b.blast, (e) => { damageEnemy(e, b.dmg, 'fire', false); });
    burst(b.x, b.y, '#ffb36b', 14, 190);
    state.shake = Math.max(state.shake, 4);
    emit('explode');
    b.gone = true;
  }

  function explodeMissile(b) {
    eachEnemy(b.x, b.y, b.blast, (e) => { damageEnemy(e, b.dmg * 0.5, b.weapon, true); });
    burst(b.x, b.y, '#ff9ec2', 8, 160);
    b.gone = true;
  }

  function updateProjectiles(dt) {
    const pl = state.player;
    for (const b of state.pbullets) {
      if (b.gone) continue;
      b.t += dt;
      b.life -= dt;
      if (b.kind === 'boom') {
        if (b.phase === 'out') {
          b.x += b.vx * dt; b.y += b.vy * dt;
          b.dist += Math.abs(b.speed) * dt;
          if (b.dist >= b.range) { b.phase = 'back'; b.hitIds.length = 0; }
        } else {
          const dx = pl.x - b.x, dy = pl.y - b.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          b.x += (dx / d) * b.speed * 1.15 * dt;
          b.y += (dy / d) * b.speed * 1.15 * dt;
          if (d < 20) { b.gone = true; continue; }
        }
        b.spin += dt * 14;
        hitProjectileEnemies(b, true);
        if (b.life <= 0) { b.gone = true; continue; }
      } else if (b.kind === 'fire') {
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.life <= 0) { explodeFire(b); continue; }
      } else if (b.kind === 'knife') {
        b.x += b.vx * dt; b.y += b.vy * dt;
        hitProjectileEnemies(b, false);
        if (b.life <= 0) { b.gone = true; continue; }
      } else if (b.kind === 'missile') {
        const mt = nearestEnemy(b.x, b.y, 480, null);
        if (mt) {
          const want = Math.atan2(mt.y - b.y, mt.x - b.x);
          let cur = Math.atan2(b.vy, b.vx);
          let da = want - cur;
          while (da > Math.PI) da -= TAU;
          while (da < -Math.PI) da += TAU;
          cur += clamp(da, -7.5 * dt, 7.5 * dt);
          const msp = Math.min(b.speed, Math.hypot(b.vx, b.vy) + b.speed * 2.4 * dt);
          b.vx = Math.cos(cur) * msp;
          b.vy = Math.sin(cur) * msp;
          b.spin = cur;
        }
        b.x += b.vx * dt; b.y += b.vy * dt;
        const didHit = hitProjectileEnemies(b, false);
        if (didHit || b.gone) { explodeMissile(b); continue; }
        if (b.life <= 0) { b.gone = true; continue; }
      }
      if (!b.gone && (b.x < -80 || b.y < -80 || b.x > C.ARENA.w + 80 || b.y > C.ARENA.h + 80)) b.gone = true;
    }
    if (state.pbullets.length) state.pbullets = state.pbullets.filter((b) => !b.gone);
  }

  function updateEnemyBullets(dt) {
    const p = state.player;
    for (const b of state.ebullets) {
      b.t += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const rr = b.r + P.r;
      if (dist2(b.x, b.y, p.x, p.y) <= rr * rr) {
        hurtPlayer(b.dmg, 'bullet');
        b.gone = true;
        continue;
      }
      if (b.t > b.life || b.x < -40 || b.y < -40 || b.x > C.ARENA.w + 40 || b.y > C.ARENA.h + 40) b.gone = true;
    }
    if (state.ebullets.length) state.ebullets = state.ebullets.filter((b) => !b.gone);
  }

  /* ── enemies ──────────────────────────────────────────────────────── */
  function bossFire(e, dt) {
    const p = state.player;
    e.fireT -= dt;
    if (e.fireT > 0) return;
    const kind = e.bossKind;
    if (kind === 'spiral') {
      e.fireT = 0.16;
      e.aimT = (e.aimT || 0) + 0.16;
      const a0 = e.t * 2.4;
      for (let arm = 0; arm < 2; arm++) {
        const ang = a0 + arm * Math.PI;
        spawnEnemyBullet(e.x, e.y, Math.cos(ang) * 118, Math.sin(ang) * 118, C.BOSS_BULLET.dmg, C.BOSS_BULLET.r);
      }
      if (e.aimT >= 2.4) { e.aimT = 0; aimedFan(e.x, e.y, p.x, p.y, 3, 0.34, 168, C.BOSS_BULLET.dmg); }
      return;
    }
    /* pre-fire tell: glow BOSS_TELL seconds before each burst */
    if (!e.windPending) { e.windPending = true; e.wind = C.BOSS_TELL; emit('bossTell'); return; }
    if (e.wind > 0) { e.wind -= dt; if (e.wind > 0) return; e.wind = 0; }
    e.windPending = false;
    e.phase = (e.phase + 1) % 2;
    if (kind === 'warden') {
      e.fireT = 1.6;
      if (e.phase === 0) ringBurst(e.x, e.y, 16, 122, C.BOSS_BULLET.dmg, e.t);
      else aimedFan(e.x, e.y, p.x, p.y, 3, 0.30, 176, C.BOSS_BULLET.dmg);
    } else if (kind === 'seeker') {
      e.fireT = 1.35;
      if (e.phase === 0) aimedFan(e.x, e.y, p.x, p.y, 5, 0.52, 168, C.BOSS_BULLET.dmg);
      else ringBurst(e.x, e.y, 24, 112, C.BOSS_BULLET.dmg, e.t * 0.7);
    } else { /* overlord */
      e.fireT = 1.3;
      e.aimT = (e.aimT || 0) + 1.3;
      if (e.aimT >= 2.6) { e.aimT = 0; ringBurst(e.x, e.y, 26, 118, C.BOSS_BULLET.dmg, e.t); }
      else aimedFan(e.x, e.y, p.x, p.y, 5, 0.6, 180, C.BOSS_BULLET.dmg);
      if (e.t % 0.3 < dt) {
        const sa = e.t * 3.1;
        for (let k = 0; k < 3; k++) {
          spawnEnemyBullet(e.x, e.y, Math.cos(sa + k * 2.09) * 104, Math.sin(sa + k * 2.09) * 104, C.BOSS_BULLET.dmg, C.BOSS_BULLET.r);
        }
      }
    }
  }

  function updateEnemies(dt) {
    const playing = state.mode === 'play';
    const p = state.player;
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (e.dead) continue;
      e.t += dt;
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt);
      if (e.orbitCd > 0) e.orbitCd = Math.max(0, e.orbitCd - dt);
      if (e.stun > 0) e.stun -= dt;
      const dx = p.x - e.x, dy = p.y - e.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const nx = dx / d, ny = dy / d;
      const sp = e.speed;
      if (e.stun <= 0 && playing) {
        if (e.kind === 'spitter') {
          if (d > 300) { e.vx = nx * sp; e.vy = ny * sp; }
          else if (d < 200) { e.vx = -nx * sp; e.vy = -ny * sp; }
          else { e.vx = -ny * sp * 0.7; e.vy = nx * sp * 0.7; }
        } else if (e.kind === 'runner') {
          const wob = Math.sin(e.t * 4.2) * 0.55;
          e.vx = (nx * Math.cos(wob) - ny * Math.sin(wob)) * sp;
          e.vy = (nx * Math.sin(wob) + ny * Math.cos(wob)) * sp;
        } else if (e.boss) {
          if (d > 150) { e.vx = nx * sp; e.vy = ny * sp; }
          else { e.vx = -ny * sp * 0.8; e.vy = nx * sp * 0.8; }
        } else {
          e.vx = nx * sp; e.vy = ny * sp;
        }
      } else {
        e.vx *= 0.82; e.vy *= 0.82;
      }
      /* light separation keeps the swarm readable */
      if (!e.boss) {
        const seek = e.r + 20;
        for (let j = 0; j < state.enemies.length; j++) {
          if (j === i) continue;
          const o = state.enemies[j];
          if (o.dead || o.boss) continue;
          const ox = e.x - o.x, oy = e.y - o.y;
          const dd = ox * ox + oy * oy;
          const rr = e.r + o.r;
          if (dd > 0.01 && dd < rr * rr && dd < seek * seek) {
            const dl = Math.sqrt(dd);
            const push = (rr - dl) * 3.2;
            e.vx += (ox / dl) * push;
            e.vy += (oy / dl) * push;
          }
        }
      }
      e.x += (e.vx + e.kx) * dt;
      e.y += (e.vy + e.ky) * dt;
      e.kx *= 0.86; e.ky *= 0.86;
      e.x = clamp(e.x, e.r, C.ARENA.w - e.r);
      e.y = clamp(e.y, e.r, C.ARENA.h - e.r);
      if (!playing) continue;
      if (e.boss) bossFire(e, dt);
      else if (e.kind === 'spitter') {
        e.fireT -= dt;
        if (e.fireT <= 0 && d < 520) {
          e.fireT = 3.0;
          aimedFan(e.x, e.y, p.x, p.y, 1, 0, C.EBULLET.speed, C.EBULLET.dmg + 1);
        }
      } else if (e.kind === 'elite') {
        e.fireT -= dt;
        if (e.fireT <= 0) { e.fireT = 3.2; ringBurst(e.x, e.y, 8, 120, 8, e.t * 0.5); }
      }
    }
    if (state.enemies.length) state.enemies = state.enemies.filter((e) => !e.dead);
  }

  /* ── pickups ──────────────────────────────────────────────────────── */
  function updatePickups(dt) {
    const collect = P.pickup + 8;
    const p = state.player;
    const magnet = state.stats.magnet;
    for (const g of state.gems) {
      g.t += dt;
      const dx = p.x - g.x, dy = p.y - g.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d <= magnet) g.mag = true;
      if (g.mag) {
        const sp = 210 + (magnet - d) * 1.4;
        g.x += (dx / d) * sp * dt;
        g.y += (dy / d) * sp * dt;
      } else if (d < 420) {
        g.x += (dx / d) * 26 * dt;
        g.y += (dy / d) * 26 * dt;
      }
      if (d <= collect) {
        gainXp(g.v);
        burst(g.x, g.y, g.tier === 3 ? '#c58bff' : g.tier === 2 ? '#7dffb0' : '#66e6ff', 3, 70);
        emit('pickup');
        g.gone = true;
      }
    }
    if (state.gems.length) state.gems = state.gems.filter((g) => !g.gone);
    for (const c of state.coins) {
      c.t += dt;
      const cx = p.x - c.x, cy = p.y - c.y;
      const cd = Math.sqrt(cx * cx + cy * cy) || 1;
      if (cd <= magnet) c.mag = true;
      if (c.mag) { c.x += (cx / cd) * 230 * dt; c.y += (cy / cd) * 230 * dt; }
      else if (cd < 360) { c.x += (cx / cd) * 22 * dt; c.y += (cy / cd) * 22 * dt; }
      if (cd <= collect) {
        state.gold += c.v;
        addFloater(c.x, c.y - 8, '+' + c.v, '#ffd76b', 11);
        emit('coin');
        c.gone = true;
      }
    }
    if (state.coins.length) state.coins = state.coins.filter((c) => !c.gone);
  }

  function updateFx(dt) {
    for (const p of state.particles) {
      p.life -= dt;
      if (p.life > 0) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= p.drag; p.vy *= p.drag; }
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const f of state.floaters) {
      f.life -= dt;
      f.y += f.vy * dt;
      f.vy *= 0.93;
    }
    state.floaters = state.floaters.filter((f) => f.life > 0);
    for (let k = state.bolts.length - 1; k >= 0; k--) {
      state.bolts[k].life -= dt;
      if (state.bolts[k].life <= 0) state.bolts.splice(k, 1);
    }
    for (let ri = state.rings.length - 1; ri >= 0; ri--) {
      const rg = state.rings[ri];
      rg.life -= dt;
      rg.r = rg.r1 * (1 - rg.life / rg.max);
      if (rg.life <= 0) state.rings.splice(ri, 1);
    }
  }

  /* ── step ─────────────────────────────────────────────────────────── */
  /* step(wallDt) slices wall time into fixed 1/60 ticks — the sim is
   * framerate-independent; callers pass raw rAF dt. */
  let stepAcc = 0;
  function step(wallDt) {
    if (wallDt > 0.25) wallDt = 0.25;   /* tab-back clamp */
    stepAcc += wallDt;
    while (stepAcc >= C.STEP) {
      stepAcc -= C.STEP;
      tick(C.STEP);
      if (state.mode !== 'play') { stepAcc = 0; break; }
    }
  }

  function tick(dt) {
    if (state.mode !== 'play') return;
    state.time += dt;
    if (state.hitFlash > 0) state.hitFlash = Math.max(0, state.hitFlash - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
    if (state.bossWarning > 0) state.bossWarning = Math.max(0, state.bossWarning - dt);

    /* player movement */
    const mp = state.player, ms = state.stats;
    if (mp.invuln > 0) mp.invuln = Math.max(0, mp.invuln - dt);
    if (ms.regen > 0 && mp.hp < ms.maxHp) mp.hp = Math.min(ms.maxHp, mp.hp + ms.regen * dt);
    if (state.curses.hunger > 0 && mp.hp > 1) mp.hp = Math.max(1, mp.hp - C.CURSES.hunger.hpDrain * state.curses.hunger * dt);
    let ix = state.input.x, iy = state.input.y;
    let mag = Math.sqrt(ix * ix + iy * iy);
    if (mag > 1) { ix /= mag; iy /= mag; mag = 1; }
    mp.moving = mag;
    if (mag > 0.05) { mp.faceX = ix / mag; mp.faceY = iy / mag; }
    mp.vx = ix * ms.speed;
    mp.vy = iy * ms.speed;
    mp.x = clamp(mp.x + mp.vx * dt, P.r + 6, C.ARENA.w - P.r - 6);
    mp.y = clamp(mp.y + mp.vy * dt, P.r + 6, C.ARENA.h - P.r - 6);

    updateWave(dt);
    updateEnemies(dt);
    updateWeapons(dt);
    updateMinions(dt);
    updateProjectiles(dt);
    updateEnemyBullets(dt);

    /* contact damage */
    for (const ce of state.enemies) {
      if (ce.dead) continue;
      const rr = ce.r + P.r;
      if (dist2(ce.x, ce.y, mp.x, mp.y) <= rr * rr) {
        hurtPlayer(ce.dmg, ce.boss ? 'boss' : 'enemy');
        const ang = Math.atan2(ce.y - mp.y, ce.x - mp.x);
        ce.kx = Math.cos(ang) * 120;
        ce.ky = Math.sin(ang) * 120;
      }
    }

    updatePickups(dt);
    updateFx(dt);

    /* endgame safety net (win() normally fires on boss death) */
    if (state.endgame && !state.endless && state.mode === 'play' && !state.boss && state.wave === C.WAVES && state.waveT > waveDefAt(C.WAVES).duration) {
      win();
    }
  }

  /* ── lifecycle ────────────────────────────────────────────────────── */
  function start(seed) {
    /* full reset — start() is idempotent so restart is a fresh run */
    const s = seed != null ? (seed >>> 0) % 1000000 : (opts.seed != null ? opts.seed : Waves.randomSeed());
    state.seed = s;
    state.schedule = Waves.generate(s);
    state.code = state.schedule.code;
    runRng = makeRng((s * 2654435761) >>> 0);
    state.mode = 'play';
    state.time = 0;
    state.wave = 1; state.waveT = 0; state.wavePlanIdx = 0;
    state.level = 1; state.xp = 0; state.xpNeed = C.XP_NEED(1);
    state.gold = 0; state.kills = 0;
    state.offers = []; state.offerCount = 0; state.levelQueue = 0;
    state.invincible = false;
    state.boss = null; state.bossWarning = 0; state.bossType = '';
    state.bossSpawnAt = 0; state.bossSpawned = false; state.pendingBoss = false;
    state.shake = 0; state.hitFlash = 0;
    state.endgame = false; state.result = null;
    state.inventory = []; state.timers = {}; state.dmgDealt = {};
    state.input = { x: 0, y: 0 };
    state.enemies = []; state.ebullets = []; state.pbullets = [];
    state.gems = []; state.coins = [];
    state.bolts = []; state.rings = []; state.minions = [];
    state.floaters = []; state.particles = [];
    state.orbitAngle = 0; state.haloTick = 0;
    state.curses = { glass: 0, hunger: 0 };
    state.runFav = [];
    state.victory = false; state.endless = 0; state.bossKills = 0;
    state.player = { x: C.ARENA.w / 2, y: C.ARENA.h / 2, vx: 0, vy: 0, hp: 0, invuln: 0, faceX: 0, faceY: -1, moving: 0 };
    slotSeq = 0;
    stepAcc = 0;
    endlessDefCache = {};
    if (opts.meta) meta = { hp: Math.round(opts.meta.hp || 0), speed: Number(opts.meta.speed) || 0, magnet: Number(opts.meta.magnet) || 0 };
    state.started = true;
    recomputeStats(false);
    state.player.hp = state.stats.maxHp;
    /* starting weapon: knife, like the 1.x run */
    state.inventory.push({ key: 'knife', type: 'weapon', level: 1 });
    state.timers.knife = 0;
    beginWave(1);
    return state;
  }

  return {
    state,
    start,
    step,
    setInput(x, y) { state.input.x = x; state.input.y = y; },
    chooseUpgrade,
    setInvincible(v) { state.invincible = !!v; },
    hurt: (dmg, source) => hurtPlayer(dmg, source),
    setMeta(m) { meta = { hp: Math.round(m.hp || 0), speed: Number(m.speed) || 0, magnet: Number(m.magnet) || 0 }; if (state.stats) recomputeStats(false); },
    on(name, fn) { (listeners[name] = listeners[name] || []).push(fn); },
    /* test helpers */
    _spawnEnemy: spawnEnemy,
    _spawnBoss: spawnBoss,
    _gainXp: gainXp,
    _damageEnemy: damageEnemy,
    _waveDefAt: waveDefAt
  };
}
