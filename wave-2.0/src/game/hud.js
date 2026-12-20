/* Wave 2.0 — hud.js
 * Read-only projection of run state for the renderer. Call once per frame;
 * the returned POJO must never be mutated or stored across frames. */

import { C } from './config.js';

function fmtTime(t) {
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return m + ':' + ('0' + s).slice(-2);
}

export function hudSnapshot(state) {
  const s = state.stats || { maxHp: 1, regen: 0 };
  return {
    mode: state.mode,
    time: state.time,
    timeText: fmtTime(state.time),
    wave: state.wave,
    waveTotal: C.WAVES,
    endless: state.endless,
    waveT: state.waveT,
    hp: Math.max(0, state.player.hp),
    maxHp: s.maxHp,
    level: state.level,
    xp: state.xp,
    xpNeed: state.xpNeed,
    xpFrac: state.xpNeed > 0 ? Math.min(1, state.xp / state.xpNeed) : 0,
    kills: state.kills,
    gold: state.gold,
    score: C.SCORE(state),
    inventory: state.inventory.map((it) => ({
      key: it.key, type: it.type, level: it.level, evolved: !!it.evolved
    })),
    curses: { glass: state.curses.glass, hunger: state.curses.hunger },
    boss: state.boss ? {
      kind: state.boss.bossKind,
      hp: Math.max(0, state.boss.hp),
      hpMax: state.boss.maxHp,
      frac: Math.max(0, state.boss.hp / state.boss.maxHp)
    } : null,
    bossWarning: state.bossWarning,
    bossType: state.bossWarning > 0 ? state.bossType : '',
    offers: state.offers,
    levelQueue: state.levelQueue,
    hitFlash: state.hitFlash,
    shake: state.shake,
    victory: state.victory,
    result: state.result,
    counts: {
      enemies: state.enemies.length,
      pbullets: state.pbullets.length,
      ebullets: state.ebullets.length,
      gems: state.gems.length,
      coins: state.coins.length
    }
  };
}
