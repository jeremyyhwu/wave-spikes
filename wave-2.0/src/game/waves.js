/* Wave 2.0 — waves.js (port of wave-survivor-patch/src/waves.js)
 * Deterministic wave schedule: run seed fully decides every wave's duration,
 * composition, count, spawn timings and boss. Same code -> same schedule. */

import { C } from './config.js';
import { makeRng, encodeCode, digest } from './rng.js';

export function weightsFor(wave) {
  return {
    chaser: 46,
    runner: wave >= 2 ? 20 : 0,
    tank: wave >= 4 ? 10 + wave * 0.8 : 0,
    spitter: wave >= 3 ? 12 : 0,
    elite: wave >= 4 ? 3 + wave * 0.5 : 0
  };
}

export function bossFor(wave) {
  if (wave === 18) return 'overlord';
  if (wave % 5 === 0) {
    const idx = Math.floor(wave / 5) - 1;
    return C.BOSS_ORDER[idx % C.BOSS_ORDER.length];
  }
  return null;
}

export function generate(seed) {
  const seedNum = (seed >>> 0) % 1000000;
  const rng = makeRng((seedNum * 2654435761) >>> 0);
  const waves = [];
  for (let w = 1; w <= C.WAVES; w++) {
    const boss = bossFor(w);
    const duration = boss ? C.BOSS_WAVE_TIME : C.WAVE_TIME;
    const weights = weightsFor(w);
    let total = 12 + w * 3.5;
    if (boss) total = Math.round(total * (w === 5 && C.FIRST_BOSS ? C.FIRST_BOSS.addMul : 0.8));
    const keys = [];
    let sum = 0;
    for (const k in weights) { if (weights[k] > 0) { keys.push(k); sum += weights[k]; } }
    const counts = {};
    const types = [];
    for (let i = 0; i < total; i++) {
      const r = rng.next() * sum;
      let acc = 0;
      let pickKey = keys[0];
      for (let ki = 0; ki < keys.length; ki++) {
        acc += weights[keys[ki]];
        if (r <= acc) { pickKey = keys[ki]; break; }
      }
      types.push(pickKey);
      counts[pickKey] = (counts[pickKey] || 0) + 1;
    }
    /* Spawn rhythm: evenly spread with seeded jitter, strictly increasing. */
    const plan = [];
    const slot = (duration * 0.88) / total;
    let t = 0;
    for (let p = 0; p < total; p++) {
      if (p < 3) t = 0.6 + p * 0.25;       /* opening cluster: arena never empty */
      else t += slot * (0.72 + rng.next() * 0.56);
      plan.push({ t: Math.round(t * 100) / 100, type: types[p] });
    }
    waves.push({
      index: w,
      duration,
      count: total,
      interval: Math.round(slot * 1000) / 1000,
      counts,
      boss,
      hpMul: Math.round((1 + 0.09 * (w - 1)) * 1000) / 1000,
      speedMul: Math.round((1 + 0.015 * (w - 1)) * 1000) / 1000,
      plan
    });
  }
  const out = { seed: seedNum, code: encodeCode(seedNum), waves };
  out.digest = digest(out.waves);
  return out;
}

export function randomSeed() {
  return Math.floor(Math.random() * 1000000);
}

/* Endless waves (hard tier): lazily generated past wave 18, compounding
 * density/HP/elite share; deterministic per (seed, wave). */
export function endlessWave(seedNum, w) {
  const k = w - C.WAVES;
  const rng = makeRng(((seedNum >>> 0) * 2654435761 + w * 1013904223) >>> 0);
  const E = C.ENDLESS;
  const duration = E.waveTime;
  const weights = {
    chaser: 34, runner: 18,
    tank: 20 + k * 1.2,
    spitter: 16,
    elite: Math.min(30, 9 + k * 1.6)
  };
  const total = E.countBase + E.countGrow * k;
  const keys = [];
  let sum = 0;
  for (const k2 in weights) { keys.push(k2); sum += weights[k2]; }
  const counts = {};
  const plan = [];
  const slot = (duration * 0.88) / total;
  let t = 0;
  for (let p = 0; p < total; p++) {
    const r = rng.next() * sum;
    let acc = 0;
    let pickKey = keys[0];
    for (let ki = 0; ki < keys.length; ki++) {
      acc += weights[keys[ki]];
      if (r <= acc) { pickKey = keys[ki]; break; }
    }
    counts[pickKey] = (counts[pickKey] || 0) + 1;
    if (p < 3) t = 0.6 + p * 0.25;
    else t += slot * (0.72 + rng.next() * 0.56);
    plan.push({ t: Math.round(t * 100) / 100, type: pickKey });
  }
  return {
    index: w,
    duration,
    count: total,
    interval: Math.round(slot * 1000) / 1000,
    counts,
    boss: null,
    endless: true,
    hpMul: Math.min(40, Math.round(E.hpBase * Math.pow(E.hpGrow, k) * 1000) / 1000),
    speedMul: Math.min(E.speedCap, Math.round(E.speedBase * Math.pow(E.speedGrow, k) * 1000) / 1000),
    plan
  };
}

export function summarize(schedule) {
  return schedule.waves.map((w) => {
    const parts = [];
    for (const k in w.counts) parts.push(k + ':' + w.counts[k]);
    parts.sort();
    return w.index + '|' + w.duration + '|' + w.count + '|' + (w.boss || '-') + '|' + parts.join(',');
  });
}
