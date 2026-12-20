// @ts-check
// Wave 2.0 art direction: the candy world (approved style A, bright & cute).
// Everything is soft and edible: berry ink, frosting snow, mint candy, caramel gold,
// strawberry rose, cocoa bark and grape violet. Same ramp roles as before, new colour world.
import { rampFrom, makeStyle, Z, materialId } from '../../engine/pixelcore.js';

export const VIEW_W = 420;
export const VIEW_H = 880;
export const WORLD_W = 960;
export const WORLD_H = 1320;
export const CENTER_X = WORLD_W / 2;
export const CENTER_Y = WORLD_H / 2;

export const INK = rampFrom([0x120616, 0x1e0a24, 0x2c1033, 0x3a1640, 0x4a1e4d], 6);
export const STONE = rampFrom([0x140d16, 0x241a2b, 0x3d2c46, 0x5a4263, 0x7a5d82, 0x9d7fa3], 7);
export const SNOW = rampFrom([0xb8808e, 0xd8a8b0, 0xf0c8cc, 0xffe4e0, 0xfff8f4], 6);
export const CYAN = rampFrom([0x06333d, 0x0b6b78, 0x14b8b4, 0x5ff0d6, 0xc9fff2], 6);
export const GOLD = rampFrom([0x4a2a08, 0xa06a12, 0xf0a82a, 0xffd76b, 0xfff0b8], 6);
export const ROSE = rampFrom([0x3a0a1a, 0x7a1c36, 0xb03050, 0xf06a86, 0xffb2c0], 6);
export const BARK = rampFrom([0x2a1018, 0x4a1c28, 0x6a2c38, 0x8a4048, 0xa85858], 6);
export const VIOLET = rampFrom([0x1c0f22, 0x301a3c, 0x4a2a5c, 0x6a407e, 0x8f62a5], 6);
export const RAMPS = [INK, STONE, SNOW, CYAN, GOLD, ROSE, BARK, VIOLET];

/** Bubble-candy UI: plum glass panels, frosting ink, strawberry accent, caramel gold. */
export const UI = {
  ink: 0xffe6f2,
  dim: 0xd8a0bc,
  faint: 0x6a2c48,
  panel: 0x3a1030,
  panel2: 0x4a1840,
  line: 0x7a3058,
  cyan: 0x69f0e0,
  cyanHi: 0xc9fff2,
  gold: 0xffc84a,
  rose: 0xff7a95,
  danger: 0xff5a7a,
  black: 0x1e0a24,
};

export const MAT = {
  matte: materialId({ receive: 1, gloss: 0.05 }),
  snow: materialId({ receive: 1, gloss: 0.52, reflect: 0.04 }),
  stone: materialId({ receive: 1, gloss: 0.2 }),
  rune: materialId({ receive: 0.65, gloss: 0.35 }),
  ink: materialId({ unlit: true }),
};

export const STYLE = {
  actor: makeStyle({ z: Z.ACTOR, occ: 0, shade: 'round', mat: MAT.matte }),
  actorDark: makeStyle({ z: Z.ACTOR, occ: 0, shade: 'round', mat: MAT.matte, outline: 0x120616 }),
  enemy: makeStyle({ z: Z.ACTOR, occ: 0, shade: 'round', mat: MAT.matte, outline: 0x3a0a1a }),
  prop: makeStyle({ z: Z.PROP, occ: 80, shade: 'round', mat: MAT.stone }),
  bolt: makeStyle({ z: Z.HERO, occ: 0, emis: 150, emisGI: 70, shade: 'round', mat: MAT.rune }),
  gem: makeStyle({ z: Z.HERO, occ: 0, emis: 120, emisGI: 50, shade: 'round', mat: MAT.rune }),
  shadow: makeStyle({ z: Z.SURFACE - 0.012, occ: 0, shade: 'flat' }),
  unlit: makeStyle({ z: Z.FRONT, occ: 0, shade: 'flat', mat: MAT.ink }),
};
