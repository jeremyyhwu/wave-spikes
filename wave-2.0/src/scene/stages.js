// @ts-check
// Baked arena scene: frozen ruin floor, forest planes, obelisks, runes and foreground ink.
import {
  Z, shapeRect, shapeBlob, shapeLobes, shapeEllipse, shapeOp, shapeProfile, shapeEdge,
  formPlane, formFlat, formRelief, formRidged, formBevel, patternOf, patternSum, paintSurface,
  crownMass, bakeOcclusion, hash2, rampAt,
} from '../../engine/pixelcore.js';
import {
  WORLD_W, WORLD_H, CENTER_X, CENTER_Y,
  INK, STONE, SNOW, CYAN, GOLD, ROSE, BARK, VIOLET, MAT,
} from '../art/theme.js';
import { STAGE } from '../art/candy.js';

export const OBELISKS = [
  { x: 480, y: 392, h: 82, w: 25, r: 20, seed: 11 },
  { x: 306, y: 500, h: 62, w: 21, r: 17, seed: 21 },
  { x: 654, y: 500, h: 66, w: 22, r: 18, seed: 31 },
  { x: 260, y: 748, h: 72, w: 23, r: 18, seed: 41 },
  { x: 700, y: 748, h: 74, w: 24, r: 19, seed: 51 },
  { x: 372, y: 950, h: 58, w: 19, r: 16, seed: 61 },
  { x: 588, y: 950, h: 60, w: 20, r: 16, seed: 71 },
  { x: 480, y: 1064, h: 70, w: 23, r: 18, seed: 81 },
];

export const BOUNDS = { cx: CENTER_X, cy: CENTER_Y, rx: 366, ry: 535, pad: 22 };

function paintSkyVoid(ctx) {
  const P = ctx.layers.sky;
  if (!P) return;
  P.brush({ z: 1, occ: 0 });
  P.rect(0, 0, P.w, P.h, INK[0]);
  // Bright & cute: candy dusk, chunky round cloud puffs and fat stars.
  P.rect(0, P.h * 0.3, P.w, P.h, VIOLET[0]);
  P.rect(0, P.h * 0.55, P.w, P.h, ROSE[0]);
  P.rect(0, P.h * 0.8, P.w, P.h, ROSE[1]);
  for (let i = 0; i < 12; i++) {
    const x = hash2(i, 9, 7300) * P.w, y = P.h * (0.1 + hash2(i, 10, 7300) * 0.75);
    const rx = 22 + hash2(i, 11, 7300) * 36, ry = 10 + hash2(i, 12, 7300) * 10;
    P.ellipse(x, y + ry * 0.3, rx * 1.1, ry, VIOLET[2]);
    P.ellipse(x - rx * 0.3, y - ry * 0.2, rx * 0.7, ry * 0.7, SNOW[2]);
    P.ellipse(x - rx * 0.1, y - ry * 0.5, rx * 0.4, ry * 0.4, SNOW[3]);
  }
  for (let i = 0; i < 26; i++) {
    const x = hash2(i, 13, 7400) * P.w, y = hash2(i, 14, 7400) * P.h * 0.85;
    P.rect(Math.round(x), Math.round(y), 2, 2, i % 3 ? SNOW[4] : GOLD[3]);
  }
  P.ellipse(P.w * 0.2, P.h * 0.14, 18, 18, GOLD[2]);
  P.ellipse(P.w * 0.2, P.h * 0.14, 8, 8, GOLD[4]);
  // A candy moon with a face and a sprinkle orbit - the sky is a toy, not a night.
  const mx = P.w * 0.8, my = P.h * 0.17;
  P.ellipse(mx, my, 30, 30, SNOW[2]);
  P.ellipse(mx - 5, my - 5, 24, 24, SNOW[3]);
  P.ellipse(mx - 10, my - 10, 12, 12, SNOW[4]);
  P.ellipse(mx - 9, my - 3, 3, 4, INK[0]);
  P.ellipse(mx + 9, my - 3, 3, 4, INK[0]);
  P.ellipse(mx - 14, my + 6, 4, 2, ROSE[2]);
  P.ellipse(mx + 14, my + 6, 4, 2, ROSE[2]);
  P.line(mx - 6, my + 8, mx, my + 11, INK[0], 1);
  P.line(mx, my + 11, mx + 6, my + 8, INK[0], 1);
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI * 2 / 10 + 0.3;
    P.ellipse(mx + Math.cos(a) * 38, my + Math.sin(a) * 38, 2, 2, i % 2 ? ROSE[3] : GOLD[3]);
  }
}

function paintFarCanopy(ctx) {
  const P = ctx.layers.bg3;
  if (!P) return;
  P.brush({ z: ctx.stack?.planes?.[2]?.z ?? 0.92, occ: 0 });
  P.rect(0, 0, P.w, P.h, VIOLET[0]);
  const seed = 3000;
  for (let i = 0; i < 18; i++) {
    const x = hash2(i, 1, seed) * P.w, y = hash2(i, 2, seed) * P.h;
    const rx = 46 + hash2(i, 3, seed) * 80, ry = 24 + hash2(i, 4, seed) * 52;
    P.brush({ z: ctx.stack?.planes?.[2]?.z ?? 0.92, occ: 0 });
    crownMass(P, { x, y, rx, ry, ramp: VIOLET, body: 1 + (i % 2), clumps: 3 + (i % 3), gaps: 0.36, marks: 0.16, seed: seed + i });
  }
}

function paintMidCanopy(ctx) {
  const P = ctx.layers.bg2;
  if (!P) return;
  const z = ctx.stack?.planes?.[1]?.z ?? 0.8;
  P.brush({ z, occ: 0 });
  P.rect(0, 0, P.w, P.h, INK[1]);
  for (let i = 0; i < 24; i++) {
    const edge = i % 4, u = hash2(i, 5, 4300), v = hash2(i, 6, 4300);
    const wx = edge < 2 ? u * WORLD_W : (edge === 2 ? 20 + u * 120 : WORLD_W - 20 - u * 120);
    const wy = edge < 2 ? (edge === 0 ? 15 + v * 190 : WORLD_H - 15 - v * 190) : v * WORLD_H;
    const [x, y] = ctx.toLayer('bg2', wx, wy);
    const inward = edge === 0 ? 1 : edge === 1 ? -1 : 0;
    P.brush({ z: z + 0.012, occ: 0 });
    if (edge < 2) {
      const tl = 32 + hash2(i, 15, 4300) * 42;
      P.line(x, y, x + (hash2(i, 16, 4300) - 0.5) * 12, y + inward * tl, BARK[1], 5 + (i % 3));
      P.line(x, y + inward * tl * 0.45, x + 13, y + inward * (tl * 0.45 + 12), BARK[1], 2);
    }
    P.brush({ z, occ: 0 });
    crownMass(P, {
      x, y, rx: 34 + hash2(i, 7, 4300) * 58, ry: 28 + hash2(i, 8, 4300) * 54,
      ramp: BARK, body: 2, clumps: 3 + (i % 4), gaps: 0.28, marks: 0.2, seed: 4300 + i,
    });
    // snow cap on the upper crown masses: material, not painted light
    P.brush({ z: z - 0.012, occ: 0 });
    crownMass(P, {
      x: x - 3, y: y - 8, rx: 18 + hash2(i, 9, 4300) * 28, ry: 9 + hash2(i, 10, 4300) * 18,
      ramp: SNOW, body: 1, clumps: 2, gaps: 0.45, marks: 0.08, seed: 4500 + i,
    });
  }
}

function paintNearForest(ctx) {
  const P = ctx.layers.bg1;
  if (!P) return;
  const z = ctx.stack?.planes?.[0]?.z ?? 0.68;
  P.brush({ z, occ: 0 });
  P.rect(0, 0, P.w, P.h, BARK[0]);
  // dense irregular tree-wall crowns around the arena perimeter, varied per instance.
  for (let i = 0; i < 32; i++) {
    const side = i % 4, q = hash2(i, 11, 5200), spread = hash2(i, 12, 5200);
    let wx, wy;
    if (side === 0) { wx = q * WORLD_W; wy = 18 + spread * 95; }
    else if (side === 1) { wx = q * WORLD_W; wy = WORLD_H - 18 - spread * 95; }
    else if (side === 2) { wx = 16 + spread * 82; wy = q * WORLD_H; }
    else { wx = WORLD_W - 16 - spread * 82; wy = q * WORLD_H; }
    const [x, y] = ctx.toLayer('bg1', wx, wy);
    const rx = 42 + hash2(i, 13, 5200) * 62, ry = 32 + hash2(i, 14, 5200) * 56;
    P.brush({ z: z + 0.012, occ: 0 });
    const dxIn = side === 2 ? 1 : side === 3 ? -1 : 0;
    const dyIn = side === 0 ? 1 : side === 1 ? -1 : 0;
    const tl = 34 + hash2(i, 15, 5200) * 52;
    const lean = (hash2(i, 16, 5200) - 0.5) * 14;
    P.line(x, y, x + dxIn * tl + lean * (1 - Math.abs(dxIn)), y + dyIn * tl + lean * (1 - Math.abs(dyIn)), BARK[1], 6 + (i % 3));
    if (i % 2 === 0) P.line(x, y + dyIn * tl * 0.35, x + dxIn * (tl * 0.35) + 16, y + dyIn * (tl * 0.35 + 12), BARK[2], 2);
    P.brush({ z: z - 0.006, occ: 40 });
    crownMass(P, { x, y, rx, ry, ramp: BARK, body: 2, clumps: 4, gaps: 0.24, marks: 0.24, seed: 5200 + i });
    if (i % 3 !== 0) {
      P.brush({ z: z - 0.018, occ: 0 });
      crownMass(P, { x: x - 2, y: y - ry * 0.28, rx: rx * 0.48, ry: ry * 0.26, ramp: SNOW, body: 1, clumps: 2, gaps: 0.42, marks: 0.08, seed: 5400 + i });
    }
  }
}

function floorShape() {
  let s = shapeBlob(CENTER_X, CENTER_Y, 414, 594, { amp: 0.045, lobes: 5, seed: 920 });
  return shapeEdge(s, { kind: 'wobble', amp: 3, cell: 24, seed: 921 });
}

function paintArenaFloor(ctx) {
  const P = ctx.layers.surface;
  const s = floorShape();
  const form = formPlane({ pitch: 58, yaw: -4 });
  paintSurface(P, s, form, {
    ramp: SNOW, body: 0, vary: 0.18, wear: 0.18, detail: 1, occ: 0, seed: 911,
    light: MAT.snow,
    pattern: patternSum(
      patternOf('cells', { cell: [42, 34], cracks: 0.42, shear: 0.32, seed: 912, relief: 1 }),
      patternOf('marks', { amount: 0.018, seed: 914 }),
    ),
  }, { z: Z.SURFACE, origin: [CENTER_X, CENTER_Y] });

  // Broken snow drift islands inside the arena floor. They sit just above the stone and keep the open floor calm.
  for (let i = 0; i < 13; i++) {
    const a = hash2(i, 21, 930) * Math.PI * 2, rr = 220 + hash2(i, 22, 930) * 355;
    const x = CENTER_X + Math.cos(a) * rr * 0.78, y = CENTER_Y + Math.sin(a) * rr * 1.05;
    const rx = 20 + hash2(i, 23, 930) * 44, ry = 9 + hash2(i, 24, 930) * 22;
    const drift = shapeEdge(shapeLobes(x, y, rx, ry, { n: 4 + (i % 3), seed: 930 + i, core: 0.66 }), { kind: 'scallop', amp: STAGE.scallop, cell: 9, seed: 930 + i });
    paintSurface(P, drift, formRelief({ shape: drift, round: STAGE.driftRound, seed: 930 + i }), {
      ramp: SNOW, body: i % 2, vary: 0.18, wear: 0.16, occ: 0, seed: 930 + i,
      light: MAT.snow,
      pattern: patternOf('clumps', { cell: [13, 9], gap: 0.18, seed: 930 + i }),
    }, { z: Z.SURFACE - 0.018, ztest: false, origin: [x, y] });
  }

  // Frozen debris field: ice-shard clusters and snow lumps breaking up the open floor,
  // drawn as cheap brush work so the bake stays fast. Positions keep clear of the rune circle.
  P.brush({ z: Z.SURFACE - 0.022, occ: 26, ztest: false });
  for (let i = 0; i < 9; i++) {
    const a = hash2(i, 31, 950) * Math.PI * 2, rr = 175 + hash2(i, 32, 950) * 380;
    const x = CENTER_X + Math.cos(a) * rr * 0.74, y = CENTER_Y + Math.sin(a) * rr * 1.02;
    const n = 2 + (i % 2);
    for (let k = 0; k < n; k++) {
      const ox = (hash2(i, 33 + k, 950) - 0.5) * 16, oy = (hash2(i, 40 + k, 950) - 0.5) * 10;
      const sc = 3 + hash2(i, 50 + k, 950) * 5;
      const lean = (hash2(i, 60 + k, 950) - 0.5) * sc * 0.8;
      P.tri(x + ox - sc * 0.6, y + oy + sc * 0.4, x + ox + sc * 0.6, y + oy + sc * 0.4, x + ox + lean, y + oy - sc, STONE[2 + (k % 2)]);
      P.line(x + ox - sc * 0.6, y + oy + sc * 0.4, x + ox + lean, y + oy - sc, SNOW[2], 1);
    }
  }
  for (let i = 0; i < 16; i++) {
    const a = hash2(i, 71, 951) * Math.PI * 2, rr = 130 + hash2(i, 72, 951) * 420;
    const x = CENTER_X + Math.cos(a) * rr * 0.76, y = CENTER_Y + Math.sin(a) * rr * 1.04;
    const rx = 2.5 + hash2(i, 73, 951) * 5, ry = rx * (0.45 + hash2(i, 74, 951) * 0.3);
    P.ellipse(x, y, rx, ry, SNOW[1 + (i % 2)]);
    P.ellipse(x - rx * 0.2, y - ry * 0.4, rx * 0.55, ry * 0.5, SNOW[2 + (i % 2)]);
  }

  // Candy flourishes on the frosting floor, composition untouched: sprinkle dots, then gumdrops
  // and lollipops. They are decoration, so they stay off the rune circle and out of the play path.
  for (let i = 0; i < 24; i++) {
    const a = hash2(i, 83, 953) * Math.PI * 2, rr = 140 + hash2(i, 84, 953) * 410;
    const x = CENTER_X + Math.cos(a) * rr * 0.76, y = CENTER_Y + Math.sin(a) * rr * 1.03;
    const c = i % 3 === 0 ? ROSE[3] : i % 3 === 1 ? GOLD[3] : CYAN[3];
    P.brush({ z: Z.SURFACE - 0.03, occ: 0, ztest: false });
    P.ellipse(x, y, 2.6, 2.0, c);
    P.ellipse(x - 0.7, y - 0.7, 1.1, 0.9, c === ROSE[3] ? ROSE[4] : c === GOLD[3] ? GOLD[4] : CYAN[4]);
  }
  for (let i = 0; i < 12; i++) {
    const a = hash2(i, 85, 954) * Math.PI * 2, rr = 160 + hash2(i, 86, 954) * 380;
    const x = CENTER_X + Math.cos(a) * rr * 0.76, y = CENTER_Y + Math.sin(a) * rr * 1.03;
    const c = i % 3 === 0 ? ROSE[3] : i % 3 === 1 ? GOLD[3] : CYAN[3];
    P.brush({ z: Z.SURFACE - 0.032, occ: 0, ztest: false });
    P.ellipse(x, y, 5, 3.6, c);
    P.ellipse(x, y - 2, 4, 2, SNOW[3]);
    P.rect(x - 2, y - 1, 1, 1, SNOW[4]);
  }
  for (let i = 0; i < 4; i++) {
    const a = hash2(i, 87, 955) * Math.PI * 2, rr = 200 + hash2(i, 88, 955) * 320;
    const x = CENTER_X + Math.cos(a) * rr * 0.76, y = CENTER_Y + Math.sin(a) * rr * 1.03;
    P.brush({ z: Z.SURFACE - 0.032, occ: 0, ztest: false });
    P.ellipse(x, y, 6, 6, ROSE[2]);
    P.ellipse(x, y, 4, 4, SNOW[3]);
    P.ellipse(x, y, 2, 2, ROSE[3]);
    P.rect(x, y + 6, 1, 10, SNOW[2]);
  }
}

function paintRuneCircle(ctx) {
  const P = ctx.layers.surface;
  const cx = CENTER_X, cy = CENTER_Y;
  const outer = shapeEllipse(cx, cy, 158, 158), inner = shapeEllipse(cx, cy, 148, 148);
  const ring = shapeOp(outer, inner, 'sub');
  paintSurface(P, ring, formFlat(), {
    ramp: CYAN, body: 2, emis: 38, occ: 0, seed: 960,
    light: MAT.rune,
    pattern: patternOf('marks', { amount: 0.04, seed: 961 }),
  }, { z: Z.SURFACE - 0.026, ztest: false });

  const innerOuter = shapeEllipse(cx, cy, 82, 82), innerCut = shapeEllipse(cx, cy, 76, 76);
  paintSurface(P, shapeOp(innerOuter, innerCut, 'sub'), formFlat(), {
    ramp: CYAN, body: 1, emis: 26, occ: 0, seed: 962, light: MAT.rune,
  }, { z: Z.SURFACE - 0.025, ztest: false });

  // Radial inscription ticks: broad enough to survive the finishing join, broken unevenly round the ring.
  P.brush({ z: Z.SURFACE - 0.03, occ: 0, emis: 58, ztest: false });
  for (let i = 0; i < 40; i++) {
    if (hash2(i, 2, 970) < 0.18) continue;
    const a = (i / 40) * Math.PI * 2, r0 = 112 + hash2(i, 3, 970) * 8, len = 7 + hash2(i, 4, 970) * 13;
    const x0 = cx + Math.cos(a) * r0, y0 = cy + Math.sin(a) * r0;
    const x1 = cx + Math.cos(a) * (r0 + len), y1 = cy + Math.sin(a) * (r0 + len);
    P.line(x0, y0, x1, y1, CYAN[3 + (i % 2)], 2);
  }
  P.brush({ emis: 0, ztest: true });
}

function paintObelisk(ctx, o) {
  const P = ctx.layers.surface;
  // contact footprint / broken base stones
  const base = shapeLobes(o.x, o.y + 4, o.w * 1.45, o.w * 0.62, { n: 4, seed: o.seed + 200, core: 0.72 });
  paintSurface(P, base, formRelief({ shape: base, round: STAGE.rockRound, seed: o.seed + 201 }), {
    ramp: STONE, body: 3, vary: 0.35, wear: 0.45, occ: 150, seed: o.seed + 202, light: MAT.stone,
    pattern: patternOf('cells', { cell: [9, 7], cracks: 0.55, seed: o.seed + 203 }),
  }, { z: Z.PROP + 0.025, origin: [o.x, o.y] });

  const yTop = Math.round(o.y - o.h);
  let body = shapeProfile(o.x, yTop, o.h, (t) => (o.w * (0.42 + 0.58 * (1 - t))) / 2, { lean: (t) => Math.sin(t * Math.PI) * (hash2(o.seed, 1, 5) - 0.5) * 5 });
  body = shapeEdge(body, { kind: 'chip', amp: 2, cell: 7, seed: o.seed + 1, share: 0.25 });
  paintSurface(P, body, formRelief({ shape: body, round: Math.max(3, o.w * STAGE.obeliskRound), bumps: [[0.04, 2]], seed: o.seed + 2 }), {
    ramp: STONE, body: 3, vary: 0.3, wear: 0.42, occ: 220, seed: o.seed + 3, light: MAT.stone,
    pattern: patternSum(
      patternOf('cells', { cell: [13, 11], cracks: 0.42, seed: o.seed + 4 }),
      patternOf('streaks', { along: 'v', cell: [18, 4], amount: 0.2, seed: o.seed + 5 }),
    ),
  }, { z: Z.PROP, origin: [o.x, yTop] });

  const cap = shapeLobes(o.x, yTop + 3, o.w * 0.72, 4.5, { n: 3, seed: o.seed + 220, core: 0.7 });
  paintSurface(P, cap, formRelief({ shape: cap, round: STAGE.capRound, seed: o.seed + 221 }), {
    ramp: SNOW, body: 2, vary: 0.15, wear: 0.08, occ: 0, seed: o.seed + 222, light: MAT.snow,
  }, { z: Z.PROP - 0.012, ztest: false, origin: [o.x, yTop] });

  // cyan inlay: broken vertical vein + one cross mark, low emission so it reads as rune-lit stone.
  P.brush({ z: Z.PROP - 0.018, occ: 0, emis: 96, ztest: false });
  const veinX = o.x + (hash2(o.seed, 8, 2) - 0.5) * 4;
  const seg = Math.max(3, Math.round(o.h / 8));
  for (let k = 0; k < 5; k++) {
    if (hash2(o.seed, k, 9) < 0.2) continue;
    const y0 = yTop + 9 + k * seg, y1 = Math.min(o.y - 8, y0 + seg * 0.56);
    P.line(veinX + (k % 2), y0, veinX - (k % 2), y1, CYAN[3], 2);
  }
  P.line(o.x - 4, yTop + o.h * 0.38, o.x + 4, yTop + o.h * 0.38, CYAN[4], 2);
  P.brush({ emis: 0, ztest: true });
}

function paintObelisks(ctx) {
  for (const o of OBELISKS) paintObelisk(ctx, o);
}

function paintBoundaryTeeth(ctx) {
  const P = ctx.layers.surface;
  // Low stones and frozen saplings at the playable rim: a visible boundary without a hard rectangular wall.
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + (hash2(i, 1, 780) - 0.5) * 0.08;
    const rx = 390 + (hash2(i, 2, 780) - 0.5) * 20, ry = 574 + (hash2(i, 3, 780) - 0.5) * 24;
    const x = CENTER_X + Math.cos(a) * rx, y = CENTER_Y + Math.sin(a) * ry;
    const rock = shapeLobes(x, y, 10 + hash2(i, 4, 780) * 18, 6 + hash2(i, 5, 780) * 14, { n: 3, seed: 780 + i, core: 0.68 });
    paintSurface(P, rock, formRelief({ shape: rock, round: STAGE.rockRound, seed: 780 + i }), {
      ramp: i % 4 === 0 ? SNOW : STONE, body: 2, vary: 0.3, wear: 0.38, occ: 120, seed: 780 + i, light: i % 4 === 0 ? MAT.snow : MAT.stone,
      pattern: patternOf('clumps', { cell: [8, 6], seed: 780 + i }),
    }, { z: Z.PROP + 0.04, origin: [x, y] });
  }
}

function paintForegroundInk(ctx) {
  const P = ctx.layers.fore;
  if (!P) return;
  P.brush({ z: 0.14, occ: 0 });
  // Broken black-blue branches at corners and the extreme side edges; the centre stays clear.
  for (let i = 0; i < 18; i++) {
    const corner = i % 4, q = hash2(i, 1, 8600), len = 60 + hash2(i, 2, 8600) * 105;
    let x0, y0, x1, y1;
    if (corner === 0) { x0 = -20 + q * 120; y0 = 20 + q * 80; x1 = x0 + len; y1 = y0 + 30 + q * 70; }
    else if (corner === 1) { x0 = P.w + 20 - q * 120; y0 = 20 + q * 80; x1 = x0 - len; y1 = y0 + 30 + q * 70; }
    else if (corner === 2) { x0 = -20 + q * 120; y0 = P.h - 20 - q * 80; x1 = x0 + len; y1 = y0 - 30 - q * 70; }
    else { x0 = P.w + 20 - q * 120; y0 = P.h - 20 - q * 80; x1 = x0 - len; y1 = y0 - 30 - q * 70; }
    P.brush({ z: 0.14, occ: 0 });
    P.line(x0, y0, x1, y1, INK[0], 4);
    P.line(x0 + (x1 - x0) * 0.42, y0 + (y1 - y0) * 0.42, x0 + (x1 - x0) * 0.58 + 24, y0 + (y1 - y0) * 0.58 - 20, INK[1], 3);
    P.line(x0 + (x1 - x0) * 0.62, y0 + (y1 - y0) * 0.62, x0 + (x1 - x0) * 0.74 - 20, y0 + (y1 - y0) * 0.74 + 18, INK[1], 3);
  }
}

export function createArenaStages() {
  return [
    { name: 'sky void', paint: paintSkyVoid },
    { name: 'far canopy', paint: paintFarCanopy },
    { name: 'mid canopy', paint: paintMidCanopy },
    { name: 'near forest', paint: paintNearForest },
    { name: 'arena floor', paint: paintArenaFloor },
    { name: 'rune circle', paint: paintRuneCircle },
    { name: 'boundary teeth', paint: paintBoundaryTeeth },
    { name: 'obelisks', paint: paintObelisks },
    { name: 'contact shade', paint(ctx) { if (ctx.layers.surface) bakeOcclusion(ctx.layers.surface, { reach: 3, levels: 2, thin: 2 }); } },
    { name: 'foreground ink', paint: paintForegroundInk },
  ];
}
