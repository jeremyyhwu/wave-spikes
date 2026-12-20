/* Wave 2.0 — config.js (port of wave-survivor-patch/src/config.js)
 * Single source of truth for every gameplay number. Pure data.
 * Cut vs 1.x: co-op, milestone, forms/energy, daily mutators, first-run
 * grace, meta persistence — see docs/PORT-MAP.md. */

export const C = {
  VERSION: '2.0.0',
  STEP: 1 / 60,

  ARENA: { w: 2600, h: 2600 },

  PLAYER: { r: 13, speed: 178, hp: 120, invuln: 0.95, magnet: 150, pickup: 16 },

  /* 18 waves; bosses on 5 / 10 / 15 and a final boss on 18. */
  WAVES: 18,
  WAVE_TIME: 36,
  BOSS_WAVE_TIME: 46,

  /* Early-game mercy curve: contact + bullet damage ramps 0.62→1.0 @ w7. */
  WAVE_DMG_MUL: (w) => Math.min(1, 0.62 + (w - 1) * (0.38 / 6)),
  WAVE_DMG_MUL_HARD: (w) => Math.min(1, 0.8 + (w - 1) * (0.2 / 6)),

  /* Wave-5 boss is the teaching boss (real fight, tuned to lose to). */
  FIRST_BOSS: { hpMul: 0.55, dmgMul: 0.75, addMul: 0.6 },

  POOLS: { enemies: 120, ebullets: 160, pbullets: 160, gems: 100, coins: 40, floaters: 60, particles: 180 },

  XP_LEVEL_CAP: 30,
  CRIT_BASE: 0.05,
  CRIT_MULT: 1.5,

  SPAWN: { min: 500, max: 640 },
  ENGAGE_R: 340,
  RAMP: { at: 60, perMin: 0.12, cap: 0.5 },

  /* Weapons. levels[i] is the stat block at level i+1. */
  WEAPONS: [
    { key: 'knife', kind: 'projectile', color: '#eaf6ff', levels: [
      { dmg: 12, cd: 0.62, count: 1, pierce: 1, speed: 430 },
      { dmg: 16, cd: 0.56, count: 1, pierce: 1, speed: 440 },
      { dmg: 21, cd: 0.50, count: 2, pierce: 1, speed: 450 },
      { dmg: 27, cd: 0.45, count: 2, pierce: 2, speed: 460 },
      { dmg: 34, cd: 0.40, count: 3, pierce: 2, speed: 470 } ] },
    { key: 'halo', kind: 'aura', color: '#7df9d2', levels: [
      { dmg: 6, cd: 0.55, radius: 50 }, { dmg: 9, cd: 0.55, radius: 56 },
      { dmg: 10, cd: 0.55, radius: 58 }, { dmg: 13, cd: 0.55, radius: 66 },
      { dmg: 17, cd: 0.55, radius: 75 } ] },
    { key: 'bolt', kind: 'chain', color: '#9fd0ff', levels: [
      { dmg: 14, cd: 2.6, chains: 2, range: 420, jump: 180 },
      { dmg: 19, cd: 2.4, chains: 3, range: 430, jump: 185 },
      { dmg: 25, cd: 2.2, chains: 3, range: 440, jump: 190 },
      { dmg: 33, cd: 2.0, chains: 4, range: 450, jump: 200 },
      { dmg: 42, cd: 1.8, chains: 5, range: 470, jump: 210 } ] },
    { key: 'boomer', kind: 'boomerang', color: '#ffd46b', levels: [
      { dmg: 11, cd: 1.70, count: 1, range: 210, speed: 430 },
      { dmg: 15, cd: 1.55, count: 1, range: 230, speed: 440 },
      { dmg: 20, cd: 1.40, count: 2, range: 250, speed: 450 },
      { dmg: 26, cd: 1.25, count: 2, range: 270, speed: 460 },
      { dmg: 33, cd: 1.10, count: 2, range: 300, speed: 470 } ] },
    { key: 'orbit', kind: 'orbit', color: '#c7a6ff', levels: [
      { dmg: 8, blades: 1, radius: 58, hit: 0.45, spin: 2.1 },
      { dmg: 10, blades: 2, radius: 60, hit: 0.45, spin: 2.2 },
      { dmg: 13, blades: 2, radius: 62, hit: 0.45, spin: 2.3 },
      { dmg: 17, blades: 3, radius: 66, hit: 0.45, spin: 2.4 },
      { dmg: 22, blades: 4, radius: 70, hit: 0.45, spin: 2.5 } ] },
    { key: 'fire', kind: 'aoe', color: '#ff9b5c', levels: [
      { dmg: 20, cd: 2.5, blast: 62, flight: 0.55 },
      { dmg: 27, cd: 2.3, blast: 68, flight: 0.52 },
      { dmg: 35, cd: 2.1, blast: 74, flight: 0.50 },
      { dmg: 45, cd: 1.9, blast: 82, flight: 0.48 },
      { dmg: 58, cd: 1.7, blast: 92, flight: 0.46 } ] },

    /* Round-2 pool (extended:true — on by default in 2.0). */
    { key: 'missile', kind: 'missile', color: '#ff6b9d', ext: true, levels: [
      { dmg: 15, cd: 1.90, count: 2, speed: 380, blast: 34 },
      { dmg: 19, cd: 1.80, count: 2, speed: 390, blast: 38 },
      { dmg: 24, cd: 1.70, count: 3, speed: 400, blast: 42 },
      { dmg: 30, cd: 1.55, count: 3, speed: 415, blast: 46 },
      { dmg: 38, cd: 1.40, count: 4, speed: 430, blast: 52 } ] },
    { key: 'nova', kind: 'nova', color: '#8fd8ff', ext: true, levels: [
      { dmg: 16, cd: 3.00, radius: 110, push: 90 },
      { dmg: 21, cd: 2.80, radius: 120, push: 100 },
      { dmg: 27, cd: 2.60, radius: 130, push: 110 },
      { dmg: 35, cd: 2.40, radius: 140, push: 120 },
      { dmg: 44, cd: 2.20, radius: 152, push: 130 } ] },
    { key: 'summon', kind: 'summon', color: '#a8ff9e', ext: true, levels: [
      { dmg: 9,  count: 1, speed: 330, bite: 0.5 },
      { dmg: 12, count: 1, speed: 340, bite: 0.5 },
      { dmg: 15, count: 2, speed: 350, bite: 0.5 },
      { dmg: 19, count: 2, speed: 360, bite: 0.45 },
      { dmg: 24, count: 3, speed: 375, bite: 0.45 } ] },
    { key: 'beam', kind: 'beam', color: '#ffe98a', ext: true, levels: [
      { dmg: 26, cd: 3.20, len: 620, width: 30 },
      { dmg: 34, cd: 3.00, len: 650, width: 32 },
      { dmg: 43, cd: 2.70, len: 680, width: 34 },
      { dmg: 54, cd: 2.40, len: 710, width: 37 },
      { dmg: 68, cd: 2.10, len: 760, width: 40 } ] },

    /* Evolved forms — reached only via evolve cards (hidden from pool). */
    { key: 'knifeX',   kind: 'projectile', color: '#bfe9ff', hidden: true, levels: [{ dmg: 30, cd: 0.38, count: 5, pierce: 2, speed: 480, fan: 0.42, back: true }] },
    { key: 'haloX',    kind: 'aura',       color: '#9ff5e0', hidden: true, levels: [{ dmg: 22, cd: 0.50, radius: 96, slow: 0.55 }] },
    { key: 'boltX',    kind: 'chain',      color: '#cfe6ff', hidden: true, levels: [{ dmg: 55, cd: 1.60, chains: 8, range: 480, jump: 230, nova: 18, novaR: 70 }] },
    { key: 'boomerX',  kind: 'boomerang',  color: '#ffe3a0', hidden: true, levels: [{ dmg: 40, cd: 0.95, count: 3, range: 330, speed: 480, rehit: 0.34 }] },
    { key: 'orbitX',   kind: 'orbit',      color: '#dcc4ff', hidden: true, levels: [{ dmg: 30, blades: 6, radius: 86, hit: 0.40, spin: 2.8, push: 150 }] },
    { key: 'fireX',    kind: 'aoe',        color: '#ffb98a', hidden: true, levels: [{ dmg: 60, cd: 1.60, blast: 100, flight: 0.50, count: 3 }] },
    { key: 'missileX', kind: 'missile',    color: '#ff9ec2', hidden: true, levels: [{ dmg: 34, cd: 1.20, count: 6, speed: 460, blast: 56 }] },
    { key: 'novaX',    kind: 'nova',       color: '#c4ecff', hidden: true, levels: [{ dmg: 70, cd: 1.90, radius: 172, push: 150, freeze: 1.0 }] },
    { key: 'summonX',  kind: 'summon',     color: '#d2ffc8', hidden: true, levels: [{ dmg: 30, count: 4, speed: 410, bite: 0.4, dash: true }] },
    { key: 'beamX',    kind: 'beam',       color: '#fff3b0', hidden: true, levels: [{ dmg: 95, cd: 1.80, len: 820, width: 46, back: true }] }
  ],

  /* Evolution pairs: maxed base + catalyst owned (kept, not consumed). */
  EVO: {
    knife:   { with: 'focus',  to: 'knifeX' },
    halo:    { with: 'armor',  to: 'haloX' },
    bolt:    { with: 'haste',  to: 'boltX' },
    boomer:  { with: 'swift',  to: 'boomerX' },
    orbit:   { with: 'vigor',  to: 'orbitX' },
    fire:    { with: 'regen',  to: 'fireX' },
    missile: { with: 'magnet', to: 'missileX' },
    nova:    { with: 'bolt',   to: 'novaX' },
    summon:  { with: 'halo',   to: 'summonX' },
    beam:    { with: 'fire',   to: 'beamX' }
  },

  PASSIVES: [
    { key: 'vigor',  maxLevel: 5, per: 22,   unit: 'hp' },
    { key: 'regen',  maxLevel: 5, per: 0.6,  unit: 'hp/s' },
    { key: 'swift',  maxLevel: 5, per: 0.08, unit: 'speed' },
    { key: 'haste',  maxLevel: 5, per: 0.07, unit: 'cd' },
    { key: 'magnet', maxLevel: 5, per: 0.28, unit: 'range' },
    { key: 'focus',  maxLevel: 5, per: 0.06, unit: 'crit' },
    { key: 'armor',  maxLevel: 5, per: 3,    unit: 'armor' }
  ],
  MAX_LEVEL: 5,

  ENEMIES: {
    chaser:  { hp: 18,  speed: 64,  dmg: 8,  xp: 2, gold: 0.30, r: 14, color: '#ff5f6d' },
    runner:  { hp: 12,  speed: 132, dmg: 5,  xp: 2, gold: 0.24, r: 11, color: '#ffa14a' },
    tank:    { hp: 90,  speed: 46,  dmg: 15, xp: 5, gold: 0.60, r: 21, color: '#b23a5b' },
    spitter: { hp: 32,  speed: 52,  dmg: 6,  xp: 3, gold: 0.45, r: 15, color: '#c86bff' },
    elite:   { hp: 210, speed: 62,  dmg: 14, xp: 10, gold: 1.00, r: 24, color: '#ff3d7f' }
  },

  BOSSES: {
    warden:   { name: 'warden',   baseHp: 900,  speed: 38, r: 40, dmg: 18, color: '#ff7a3d' },
    seeker:   { name: 'seeker',   baseHp: 1000, speed: 52, r: 34, dmg: 18, color: '#ff4d9d' },
    spiral:   { name: 'spiral',   baseHp: 1100, speed: 34, r: 44, dmg: 18, color: '#a06bff' },
    overlord: { name: 'overlord', baseHp: 1300, speed: 44, r: 48, dmg: 20, color: '#ffb03d' }
  },
  BOSS_ORDER: ['warden', 'seeker', 'spiral'],

  EBULLET: { r: 6, dmg: 7, speed: 150, life: 7 },
  BOSS_BULLET: { r: 7, dmg: 11, speed: 132, life: 9 },
  BOSS_TELL: 0.32,

  XP_NEED: (level) => 4 + level * 2.6,

  /* Curse cards: strength for a permanent debuff (extended pool, ≤2 stacks). */
  CURSES: {
    glass:  { dmgMul: 1.35, maxHpMul: 0.72 },
    hunger: { xpMul: 1.30, hpDrain: 0.5 }
  },

  /* Hard tier: per-wave ramps; endless generated past wave 18. */
  DIFF: {
    hard: {
      count:  (w) => { const b = w <= 6 ? w * 0.03 : 0.18 + (Math.min(w, 18) - 6) * 0.012; return 1 + b + (w > 10 ? (w - 10) * 0.020 : 0) + (w > 18 ? (w - 18) * 0.10 : 0); },
      hp:     (w) => { const b = w <= 6 ? w * 0.04 : 0.24 + (Math.min(w, 18) - 6) * 0.020; return 1 + b + (w > 10 ? (w - 10) * 0.022 : 0) + (w > 18 ? (w - 18) * 0.12 : 0); },
      speed:  (w) => 1 + Math.min(w, 24) * 0.012,
      dmg:    (w) => 1 + Math.min(w, 18) * 0.010 + (w > 18 ? (w - 18) * 0.08 : 0),
      boss:   (w) => 1 + w * 0.028 + (w >= 18 ? 0.28 : 0),
      eliteP: (w) => w < 3 ? 0 : w < 6 ? 0.035 * (w - 2) / 4 : Math.min(0.035 + (w - 6) * 0.016, 0.24)
    }
  },
  ENDLESS: {
    waveTime: 36,
    countBase: 66, countGrow: 8,
    hpBase: 1.9, hpGrow: 1.16,
    speedBase: 1.28, speedGrow: 1.02, speedCap: 1.55,
    dmgGrow: 0.08
  },

  /* Score formula used by the leaderboard. */
  SCORE: (r) => Math.round(r.kills * 10 + Math.floor(r.time) * 2 + r.level * 20 + r.gold * 2)
};

C.weaponByKey = {};
for (const w of C.WEAPONS) C.weaponByKey[w.key] = w;
C.passiveByKey = {};
for (const p of C.PASSIVES) C.passiveByKey[p.key] = p;
