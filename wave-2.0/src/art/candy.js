// @ts-check
// The candy world's light and stage constants (approved style A, bright & cute).
// Ported from the v2 style frame's directions.js A branch so the game keeps the
// exact look the owner picked: warm cream key, mint accent, berry dusk, soft bloom.

/** Key, accent and air colours (hex). */
export const MOOD = {
  key: 0xffd9a0, cyan: 0x69f0e0, gold: 0xffd76b, rose: 0xff7a95, blue: 0x7aa0ff,
  fog: 0x3a1e3a, skyTop: 0x2b1038, skyBottom: 0x582848,
};

/** LightEnv patch: key angle/colour, sky, haze, bloom, grade. */
export const ENV = {
  key: { azimuth: 105, elevation: 62, intensity: 0.88, length: 84, actor: 20, caster: 40 },
  sky: { top: 0x2b1038, bottom: 0x582848, glow: { x: 0.5, y: 0.05, radius: 0.62, radiusY: 0.9, levels: 3, dither: 0.14, color: 0xffd9a0 } },
  ambient: { near: 0x3a1a2a, far: 0x4a2a3a, form: 0.55 },
  sun: { intensity: 0.88, shadowStrength: 0.62, farShadow: 0.3, farWell: 0.62, cast: { enabled: true, dist: 96, floor: 0.28, spread: 0.1 } },
  gi: { sky: 0x7aa0ff, intensity: 0.9, emissiveGain: 1.6 },
  fog: { density: 0.38, start: 0.54, hue: 0.08, mist: 0.016, mistScale: 84 },
  shafts: { enabled: true, intensity: 0.34, levels: 3, softness: 0.24, color: 0xffd9a0 },
  bloom: { threshold: 0.86, intensity: 1.9, radius: 9, halo: 0.22, quant: 0.05, land: 0.84 },
  grade: { exposure: 1.1, contrast: 1.0, saturation: 1.18, shoulder: 0.6 },
  rim: { gain: 0.9, color: 0xffd9a0 },
  dark: 0.08, darkAmbient: 0.72,
};

/** Shape-language knobs the arena painters read (roundness, edge break, canopy fullness). */
export const STAGE = {
  driftRound: 14, obeliskRound: 0.62, capRound: 4, rockRound: 9, floorWobble: 2,
  scallop: 3, clumpBonus: 1, snowCap: 1.05, sky: 'candy', rune: [56, 36, 74],
};

/** Material sheen: clean candy highlights. */
export const GLOSS = { snow: 0.52, stone: 0.2 };
