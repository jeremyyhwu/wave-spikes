// @ts-check
// Semantic art vocabulary for Wave Survivor 2.0 - the candy world (approved style A,
// bright & cute). Mechanics never change: an enemy is still an enemy, a shot still
// travels the same line at the same speed. This module only decides what the marks
// MEAN: shots = gummy candy, enemies = squishy critters, pickups = hearts & stars,
// hero = a candy kid with a heart-lantern, UI = bubble candy (in main.js).
//
// Everything is shape + colour on the pixelcore batch/fx primitives; styles, sim
// state and ramps are passed in by main.js. No gameplay value is read or written.

const TAU = Math.PI * 2;

// ---------------------------------------------------------------------------------------------
// shared marks

/** Four-point candy sparkle: two thin crosses, plus an fx star when the fx layer is given. */
function sparkle(b, fx, x, y, r, color, alpha = 0.7) {
  const w = Math.max(0.6, r * 0.3);
  b.tri(x, y - r, x - w, y, x + w, y, color);
  b.tri(x, y + r, x - w, y, x + w, y, color);
  b.tri(x - r, y, x, y - w, x, y + w, color);
  b.tri(x + r, y, x, y - w, x, y + w, color);
  if (fx) fx.star(x, y, r * 1.5, color, alpha, 1);
}

/** A candy heart: two lobes and a point, with a gloss pixel. */
function heart(b, x, y, r, color, hi) {
  b.circle(x - r * 0.48, y - r * 0.3, r * 0.52, color);
  b.circle(x + r * 0.48, y - r * 0.3, r * 0.52, color);
  b.tri(x - r * 0.98, y - r * 0.05, x + r * 0.98, y - r * 0.05, x, y + r * 1.02, color);
  if (hi) b.pixel(x - r * 0.5, y - r * 0.42, hi);
}

/** Big friendly eyes with a highlight and blush - the cute language. */
function cuteFace(b, x, y, r, white, dark, blush) {
  b.circle(x - r * 0.34, y - r * 0.16, r * 0.3, white);
  b.circle(x + r * 0.34, y - r * 0.16, r * 0.3, white);
  b.circle(x - r * 0.3, y - r * 0.1, r * 0.16, dark);
  b.circle(x + r * 0.38, y - r * 0.1, r * 0.16, dark);
  b.pixel(x - r * 0.42, y - r * 0.28, white);
  b.pixel(x + r * 0.26, y - r * 0.28, white);
  if (blush) {
    b.ellipse(x - r * 0.62, y + r * 0.2, r * 0.16, r * 0.09, 0, blush);
    b.ellipse(x + r * 0.62, y + r * 0.2, r * 0.16, r * 0.09, 0, blush);
  }
}

// ---------------------------------------------------------------------------------------------
// pickups

/** XP gem = candy heart. */
export function drawGem(b, fx, g, R) {
  const bob = Math.sin(g.t * 4) * 1.5;
  const y = g.y + bob;
  heart(b, g.x, y - 1, 3.9, g.tier >= 3 ? R.ROSE[4] : R.ROSE[3], 0xfff3f5);
  if ((g.t * 5) % 1 < 0.35) sparkle(b, fx, g.x + 4, y - 5, 2.2, R.SNOW[4], 0.5);
}

/** Coin = star candy with a sparkle. */
export function drawCoin(b, fx, c, R) {
  const bob = Math.sin(c.t * 4.4) * 1.2;
  const y = c.y + bob;
  sparkle(b, fx, c.x, y, 3.4, R.GOLD[3], 0.6);
  b.circle(c.x, y, 1.3, R.GOLD[4]);
}

// ---------------------------------------------------------------------------------------------
// enemies

/** Boss topping per boss kind: one candy base, four different treats on top. */
function bossTopping(b, e, R, kind) {
  const r = e.r;
  if (kind === 'seeker') {
    // a cherry with a stem
    b.circle(e.x, e.y - r * 0.9, r * 0.22, R.ROSE[4]);
    b.line(e.x, e.y - r * 1.08, e.x + r * 0.18, e.y - r * 1.36, 1.5, R.BARK[3]);
    return;
  }
  if (kind === 'spiral') {
    // a lollipop swirl
    b.circle(e.x, e.y - r * 0.92, r * 0.2, R.SNOW[3]);
    b.ellipse(e.x - r * 0.05, e.y - r * 0.92, r * 0.12, r * 0.12, 0, R.VIOLET[3]);
    b.pixel(e.x + r * 0.1, e.y - r * 1.0, R.VIOLET[2]);
    return;
  }
  if (kind === 'overlord') {
    // a candle with a flame
    b.rect(e.x - 1.5, e.y - r * 1.5, 3, r * 0.5, R.SNOW[3]);
    b.ellipse(e.x, e.y - r * 1.62, 2.2, 3.2, 0, R.GOLD[4]);
    b.ellipse(e.x, e.y - r * 1.58, 1.1, 1.6, 0, R.ROSE[4]);
    return;
  }
  // warden (default): a tiny crown
  for (let i = 0; i < 3; i++) {
    b.tri(e.x - r * 0.3 + i * r * 0.3, e.y - r * 0.85,
      e.x - r * 0.42 + i * r * 0.3, e.y - r * 1.05, e.x - r * 0.18 + i * r * 0.3, e.y - r * 1.05, R.GOLD[3]);
  }
}

/** Full enemy body: squishy critters - marshmallow blob, bunny bean, cupcake bear,
 *  gumball with a straw, strawberry mochi boss - all with big glossy eyes and blush. */
export function drawEnemy(b, fx, e, p, S, R, flash) {
  const r = e.r;
  const body = flash ? 0xffe7ef : undefined;
  b.style(e.boss ? S.boss : S.enemy);
  if (e.boss) {
    const kind = e.bossKind || 'warden';
    const skin = kind === 'seeker' ? R.CYAN[2] : kind === 'spiral' ? R.VIOLET[2] : kind === 'overlord' ? R.GOLD[2] : R.ROSE[3];
    // a mochi stack with a tiny treat on top
    b.circle(e.x, e.y + r * 0.14, r * 0.85, R.SNOW[2]);
    b.circle(e.x, e.y - r * 0.35, r * 0.6, body ?? skin);
    b.pixel(e.x - r * 0.25, e.y - r * 0.5, R.SNOW[4]);
    b.pixel(e.x + r * 0.2, e.y - r * 0.42, R.SNOW[4]);
    bossTopping(b, e, R, kind);
    cuteFace(b, e.x, e.y + r * 0.05, r * 0.6, 0xffffff, R.INK[1], R.ROSE[4]);
    if (kind === 'overlord') {
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8 + e.t;
        b.pixel(e.x + Math.cos(a) * r * 1.25, e.y + Math.sin(a) * r * 1.25, R.GOLD[4]);
      }
    }
    return;
  }
  if (e.kind === 'runner') {
    // a bouncing bunny bean
    b.ellipse(e.x, e.y, r * 0.8, r * 0.9, 0, body ?? R.ROSE[3]);
    b.ellipse(e.x - r * 0.35, e.y - r * 0.95, r * 0.22, r * 0.48, -0.2, R.ROSE[2]);
    b.ellipse(e.x + r * 0.35, e.y - r * 0.95, r * 0.22, r * 0.48, 0.2, R.ROSE[2]);
    cuteFace(b, e.x, e.y - r * 0.1, r * 0.6, 0xffffff, R.INK[1], R.ROSE[4]);
  } else if (e.kind === 'tank' || e.kind === 'elite') {
    // a chunky cupcake bear
    b.circle(e.x - r * 0.62, e.y - r * 0.62, r * 0.34, R.ROSE[2]);
    b.circle(e.x + r * 0.62, e.y - r * 0.62, r * 0.34, R.ROSE[2]);
    b.circle(e.x, e.y, r, body ?? R.ROSE[3]);
    b.ellipse(e.x, e.y + r * 0.35, r * 0.45, r * 0.32, 0, R.SNOW[2]);
    b.circle(e.x, e.y + r * 0.2, r * 0.12, R.INK[1]);
    cuteFace(b, e.x, e.y - r * 0.15, r * 0.55, 0xffffff, R.INK[1], R.ROSE[4]);
    if (e.kind === 'elite') for (let i = 0; i < 5; i++) {
      const a = i * TAU / 5 + e.t;
      b.pixel(e.x + Math.cos(a) * r * 1.2, e.y + Math.sin(a) * r * 1.2, R.CYAN[4]);
    }
  } else if (e.kind === 'spitter') {
    // a gumball with a straw
    b.circle(e.x, e.y, r * 0.9, body ?? R.VIOLET[2]);
    b.circle(e.x - r * 0.25, e.y - r * 0.2, r * 0.3, R.ROSE[3]);
    b.circle(e.x + r * 0.3, e.y + r * 0.15, r * 0.24, R.CYAN[2]);
    b.rect(e.x + r * 0.2, e.y - r * 1.15, 2, r * 0.6, R.SNOW[4]);
    cuteFace(b, e.x, e.y - r * 0.05, r * 0.55, 0xffffff, R.INK[1], R.ROSE[4]);
  } else {
    // a marshmallow blob
    b.circle(e.x, e.y, r * 0.86, body ?? R.ROSE[3]);
    b.circle(e.x - r * 0.45, e.y + r * 0.15, r * 0.4, body ?? R.ROSE[2]);
    b.circle(e.x + r * 0.42, e.y + r * 0.18, r * 0.36, body ?? R.ROSE[2]);
    b.ellipse(e.x, e.y - r * 0.3, r * 0.3, r * 0.14, 0, R.SNOW[3]);
    cuteFace(b, e.x, e.y - r * 0.02, r * 0.62, 0xffffff, R.INK[1], R.ROSE[4]);
  }
}

// ---------------------------------------------------------------------------------------------
// shots

/** Player projectile: gummy worm (knife), lollipop (missile), gumdrop (fire), donut (boom). */
export function drawShot(b, fx, bl, ux, uy, S, R) {
  const x = bl.x, y = bl.y;
  b.style(bl.kind === 'boom' ? S.gold : bl.kind === 'fire' || bl.kind === 'missile' ? S.rose : S.bolt);
  if (bl.kind === 'boom') {
    // a donut drop
    b.circle(x, y, 5, R.GOLD[3]);
    b.circle(x, y, 2.2, R.ROSE[3]);
    b.pixel(x - 1, y - 3, R.GOLD[4]);
    sparkle(b, fx, x + 5, y - 4, 2, R.SNOW[4], 0.5);
  } else if (bl.kind === 'fire') {
    // a gumdrop
    b.tri(x - 5, y + 3, x + 5, y + 3, x, y - 5, R.ROSE[3]);
    b.ellipse(x, y + 2, 4.4, 2, 0, R.ROSE[2]);
    b.pixel(x - 2, y - 1, 0xfff3f5);
    fx.glow(x, y, 12, R.GOLD[3], 0.16, 1.8);
  } else if (bl.kind === 'missile') {
    // a lollipop: candy disc + swirl + stick
    b.circle(x, y, 4.4, R.ROSE[3]);
    b.circle(x, y, 2.2, R.SNOW[3]);
    b.circle(x, y, 0.9, R.ROSE[3]);
    b.line(x - ux * 4, y - uy * 4, x - ux * 10, y - uy * 10, 1.5, R.SNOW[2]);
    fx.line(x - ux * 6, y - uy * 6, x - ux * 14, y - uy * 14, 2, R.ROSE[4], 0.3);
  } else {
    // a gummy worm: striped capsule
    const a = Math.atan2(uy, ux);
    for (let i = -2; i <= 2; i++) {
      b.circle(x + Math.cos(a) * i * 2.4 - Math.sin(a) * Math.sin(i * 1.4) * 1.3,
        y + Math.sin(a) * i * 2.4 + Math.cos(a) * Math.sin(i * 1.4) * 1.3,
        2.4 - Math.abs(i) * 0.25, i % 2 ? R.ROSE[4] : R.ROSE[3]);
    }
    b.pixel(x + Math.cos(a) * 4, y + Math.sin(a) * 4 - 1, 0xfff3f5);
  }
}

/** Enemy shot: a jelly bean. */
export function drawEnemyShot(b, fx, eb, S, R) {
  b.style(S.rose);
  b.ellipse(eb.x, eb.y, eb.r + 1.5, eb.r + 0.6, 0.35, R.ROSE[3]);
  b.ellipse(eb.x - 0.5, eb.y - 1, Math.max(1.5, eb.r - 1), Math.max(1, eb.r * 0.6), 0.35, R.ROSE[4]);
  b.pixel(eb.x - 1, eb.y - 2, 0xfff3f5);
}

/** Ally minion: a candy sprite. */
export function drawMinion(b, fx, m, S, R) {
  b.style(S.gem);
  b.circle(m.x, m.y, 5, R.CYAN[3]);
  b.circle(m.x - 1.5, m.y - 1.5, 1.5, R.SNOW[4]);
  b.pixel(m.x - 2, m.y - 2, 0xffffff);
}

/** Orbit shard: a candy star. */
export function drawOrbitShard(b, fx, x, y, a, R) {
  sparkle(b, fx, x, y, 5, R.ROSE[4], 0.4);
}

/** The heart lantern: a candy heart on a stick, the readability anchor. */
export function drawLantern(b, fx, lx, ly, S, R) {
  b.style(S.gold);
  heart(b, lx, ly, 3.2, R.GOLD[3], R.GOLD[4]);
  fx.glow(lx, ly, 13, R.GOLD[3], 0.2, 2);
}

/** The hero: a candy kid - mint hood, cream face, gumdrop body, glossy eyes, blush. */
export function drawHero(b, fx, p, bob, S, R) {
  const fx0 = p.faceX || 0, fy0 = p.faceY || -1;
  b.style(S.hero);
  // wrapper tail behind
  b.tri(p.x - 5, p.y + 9 + bob, p.x + 5, p.y + 9 + bob, p.x, p.y + 3 + bob, R.ROSE[1]);
  // gumdrop body with a cream apron
  b.tri(p.x - 5.5, p.y + 10 + bob, p.x + 5.5, p.y + 10 + bob, p.x, p.y + 2 + bob, R.ROSE[3]);
  b.ellipse(p.x, p.y + 7 + bob, 4.6, 3.6, 0, R.SNOW[3]);
  // mint-candy hood, cream face
  b.circle(p.x, p.y - 6 + bob, 6, R.CYAN[2]);
  b.circle(p.x - 2 + fx0, p.y - 8.4 + bob + fy0, 2.2, R.CYAN[3]);
  b.circle(p.x + fx0 * 1.6, p.y - 5.2 + bob + fy0 * 1.5, 4.4, R.SNOW[4]);
  // eyes: chunky dark blocks, then blush
  const ex = Math.round(p.x + fx0 * 2.4), ey = Math.round(p.y - 5.4 + bob + fy0 * 2.2);
  b.rect(ex - 3, ey - 1, 2, 2, R.INK[0]);
  b.rect(ex + 1, ey - 1, 2, 2, R.INK[0]);
  b.pixel(ex - 4, ey + 2, R.ROSE[4]);
  b.pixel(ex + 4, ey + 2, R.ROSE[4]);
  // feet
  b.pixel(p.x - 2, p.y + 10 + bob, R.GOLD[3]);
  b.pixel(p.x + 2, p.y + 10 + bob, R.GOLD[3]);
}
