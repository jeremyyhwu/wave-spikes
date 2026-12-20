// @ts-check
// Wave 2.0 art direction: polar-night ink, frozen stone, electric cyan, signal gold, rose spawn.
import { rampFrom, makeStyle, Z, materialId } from '../../engine/pixelcore.js';

export const VIEW_W = 420;
export const VIEW_H = 880;
export const WORLD_W = 960;
export const WORLD_H = 1320;
export const CENTER_X = WORLD_W / 2;
export const CENTER_Y = WORLD_H / 2;

export const INK = rampFrom([0x02050c, 0x071226, 0x0d1b36, 0x14264a, 0x1d3763], 6);
export const STONE = rampFrom([0x08101f, 0x0e1a31, 0x16264a, 0x213765, 0x31507e, 0x52709a], 7);
export const SNOW = rampFrom([0x33445f, 0x5b7598, 0x8facc8, 0xc5d9e8, 0xf0f7ff], 6);
export const CYAN = rampFrom([0x042c35, 0x08656e, 0x13a7a7, 0x4fe8cd, 0xb6f7ea], 6);
export const GOLD = rampFrom([0x3b250b, 0x8a6119, 0xd59b2d, 0xffd76b, 0xffe9a8], 6);
export const ROSE = rampFrom([0x2a0714, 0x57182e, 0x8a2440, 0xe05870, 0xff9eb0], 6);
export const BARK = rampFrom([0x090b12, 0x151827, 0x25283a, 0x3b3d4e, 0x596075], 6);
export const VIOLET = rampFrom([0x100d22, 0x1c1938, 0x302a55, 0x4a3f78, 0x6f62a5], 6);
export const RAMPS = [INK, STONE, SNOW, CYAN, GOLD, ROSE, BARK, VIOLET];

export const UI = {
  ink: 0xe9f2fd,
  dim: 0x93a9cc,
  faint: 0x38445f,
  panel: 0x0d1729,
  panel2: 0x111e35,
  line: 0x213765,
  cyan: 0x4fe8cd,
  cyanHi: 0xb6f7ea,
  gold: 0xffd76b,
  rose: 0xe05870,
  danger: 0xff4d6d,
  black: 0x02050c,
};

export const MAT = {
  matte: materialId({ receive: 1, gloss: 0.05 }),
  snow: materialId({ receive: 1, gloss: 0.28, reflect: 0.04 }),
  stone: materialId({ receive: 1, gloss: 0.12 }),
  rune: materialId({ receive: 0.65, gloss: 0.35 }),
  ink: materialId({ unlit: true }),
};

export const STYLE = {
  actor: makeStyle({ z: Z.ACTOR, occ: 0, shade: 'round', mat: MAT.matte }),
  actorDark: makeStyle({ z: Z.ACTOR, occ: 0, shade: 'round', mat: MAT.matte, outline: 0x02050c }),
  enemy: makeStyle({ z: Z.ACTOR, occ: 0, shade: 'round', mat: MAT.matte, outline: 0x2a0714 }),
  prop: makeStyle({ z: Z.PROP, occ: 80, shade: 'round', mat: MAT.stone }),
  bolt: makeStyle({ z: Z.HERO, occ: 0, emis: 150, emisGI: 70, shade: 'round', mat: MAT.rune }),
  gem: makeStyle({ z: Z.HERO, occ: 0, emis: 120, emisGI: 50, shade: 'round', mat: MAT.rune }),
  shadow: makeStyle({ z: Z.SURFACE - 0.012, occ: 0, shade: 'flat' }),
  unlit: makeStyle({ z: Z.FRONT, occ: 0, shade: 'flat', mat: MAT.ink }),
};
