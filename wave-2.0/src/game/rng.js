/* Wave 2.0 — rng.js (port of wave-survivor-patch/src/rng.js)
 * Seeded RNG (mulberry32) + 6-digit challenge code. Pure data, no DOM. */

export function hash32(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  function next() {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    seed: () => s >>> 0,
    int: (n) => Math.floor(next() * n),
    range: (a, b) => a + next() * (b - a),
    pick: (arr) => arr[Math.floor(next() * arr.length)]
  };
}

export function encodeCode(seed) {
  const n = Math.max(0, Math.min(999999, Math.floor(seed) || 0));
  const s = ('00000' + n).slice(-6);
  return s.slice(0, 3) + '-' + s.slice(3);
}

export function decodeCode(text) {
  if (typeof text !== 'string') return null;
  const cleaned = text.replace(/[\s-]/g, '');
  if (!/^\d{1,6}$/.test(cleaned)) return null;
  const n = parseInt(cleaned, 10);
  if (!isFinite(n) || n < 0 || n > 999999) return null;
  return n;
}

/* Stable checksum of a wave schedule (FNV-1a over canonical JSON). */
export function digest(obj) {
  return hash32(JSON.stringify(obj)).toString(16).padStart(8, '0');
}
