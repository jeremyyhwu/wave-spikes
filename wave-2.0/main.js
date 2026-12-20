// @ts-check
// Wave Survivor 2.0 spike entry: pixelcore scene/lighting/art + the playable integration shell.
// T2 owns this file; gameplay logic is read through swe2's pure sim contract.
import {
  createApp, STEP, setFrame, withUrlEnv, mergeEnv, keyLight,
  layerStack, bakeScene, Z, buildPalette, registerPalette, hexToLinear, mixRamps,
  createCamera, createWind, createLife, createWeather, makeStyle, font, INPUT_PRESETS, createScore,
} from './engine/pixelcore.js';
import { createArenaStages } from './src/scene/stages.js';
import {
  VIEW_W, VIEW_H, WORLD_W, WORLD_H, CENTER_X, CENTER_Y,
  INK, STONE, SNOW, CYAN, GOLD, ROSE, BARK, VIOLET, RAMPS, MAT, UI,
} from './src/art/theme.js';
import { MOOD, ENV as CANDY_ENV } from './src/art/candy.js';
import {
  drawGem, drawCoin, drawEnemy as drawEnemyArt, drawShot, drawEnemyShot,
  drawMinion, drawOrbitShard, drawLantern, drawHero,
} from './src/art/vocab.js';
import { C } from './src/game/config.js';
import { createSim } from './src/game/sim.js';
import { hudSnapshot } from './src/game/hud.js';
import { botInput } from './src/game/bot.js';

const W = VIEW_W, H = VIEW_H;
setFrame(W, H);

// The pure sim is arena-size agnostic; the spike's pixelcore world is the arena it plays in.
C.ARENA.w = WORLD_W;
C.ARENA.h = WORLD_H;

// The candy world's light (approved style A): warm cream key, mint accent, berry dusk.
const CYAN_L = hexToLinear(MOOD.cyan);
const GOLD_L = hexToLinear(MOOD.gold);
const BLUE_L = hexToLinear(MOOD.blue);
const KEY_L = hexToLinear(MOOD.key);
const SKY_A = {
  ...CANDY_ENV.sky,
  top: hexToLinear(CANDY_ENV.sky.top), bottom: hexToLinear(CANDY_ENV.sky.bottom),
  glow: { ...CANDY_ENV.sky.glow, color: hexToLinear(CANDY_ENV.sky.glow.color) },
};
const AMBIENT_A = {
  ...CANDY_ENV.ambient,
  near: hexToLinear(CANDY_ENV.ambient.near).map((v) => v * 0.8),
  far: hexToLinear(CANDY_ENV.ambient.far).map((v) => v * 0.9),
};
const GI_A = { ...CANDY_ENV.gi, sky: hexToLinear(CANDY_ENV.gi.sky).map((v) => v * 0.14) };
const { key: KEY_DIR, sky: _sky, ambient: _ambient, gi: _gi, rim: RIM_A, shafts: SHAFTS_A, sun: SUN_A, ...ENV_REST } = CANDY_ENV;
const SHAFTS_AL = { ...SHAFTS_A, color: hexToLinear(SHAFTS_A.color) };
const SUN_AL = { ...SUN_A, color: KEY_L };

const STACK = layerStack({
  planes: [
    { name: 'bg1', z: 0.68 },
    { name: 'bg2', z: 0.80 },
    { name: 'bg3', z: 0.92 },
  ],
  near: 1,
  sky: true,
  haze: { color: 0x10284a, near: 0x071226, from: 0.16, to: 0.58, daylight: false },
  light: false,
  quiet: true,
});

const LIT_RAMPS = mixRamps([STONE, SNOW, CYAN, GOLD, ROSE], [CYAN_L, GOLD_L], {
  fill: [0.018, 0.028, 0.07], steps: 5, levels: 8,
});
registerPalette('wave2', buildPalette({ ramps: [...RAMPS, ...LIT_RAMPS], grey: 8 }));

const KEY_PATCH = keyLight({
  azimuth: KEY_DIR.azimuth, elevation: KEY_DIR.elevation, color: KEY_L, intensity: KEY_DIR.intensity,
  length: KEY_DIR.length, actor: KEY_DIR.actor, caster: KEY_DIR.caster, unit: [W, H],
});
const ENV = withUrlEnv(STACK.apply(mergeEnv({
  palette: 'wave2',
  sky: {
    top: hexToLinear(0x02050c), bottom: hexToLinear(0x071226), gain: 1,
    glow: { x: 0.5, y: 0.03, radius: 0.5, radiusY: 0.9, levels: 3, dither: 0.16, color: CYAN_L },
  },
  ambient: {
    near: hexToLinear(0x101a31).map((v) => v * 0.8),
    far: hexToLinear(0x17264a).map((v) => v * 0.9),
    form: 0.48, ceiling: true,
  },
  sun: {
    color: CYAN_L, intensity: 0.72, shadowStrength: 0.9,
    farShadow: 0.2, farWell: 0.5,
    cast: { enabled: true, dist: 118, floor: 0.24, spread: 0.08 },
  },
  gi: { sky: BLUE_L.map((v) => v * 0.12), intensity: 0.8, emissiveGain: 1.5, lightGain: 0.35, far: 0.48 },
  fog: { density: 0.8, start: 0.46, hue: 0.28, form: 0.48, mist: 0.025, mistScale: 90, mistSpeed: 0, emissiveCut: 0.25 },
  shafts: {
    enabled: true, color: CYAN_L, intensity: 0.5, levels: 3, levelTop: 0.62,
    zNear: 0.24, zFar: 0.94, zFrame: 0.18, sky: 0.12,
    occlusion: 0.55, midOcclusion: 0, softness: 0.18,
    bars: {
      x: 320, y: 34, count: 4, width: 14, pitch: 152, vary: 0.46,
      widen: 0.003, length: 850, edge: 3, seed: 20, dir: [0.14, 1], z: 0.24,
    },
  },
  bloom: { threshold: 0.92, intensity: 1.55, radius: 9, halo: 0.12, quant: 0.05, land: 0.82 },
  lights: {
    dither: 0.018, wobble: 0.28, wobbleScale: 10, breath: 0.018,
    shadowMin: 0.32, soak: 22, shadow: 12, normal: 0.38, penumbra: 0.16,
    pool: { enabled: true, k: 2.0, reach: 1.7, min: 0.18, own: true, normal: 0.5, levels: 0, dither: 0, wobble: 0.28 },
  },
  occlusion: { fill: 0.62, key: 0.32 },
  grade: { exposure: 1.02, contrast: 1.02, saturation: 0.98, dither: 0.035, shoulder: 0.62 },
  actorLight: 0.08,
  dark: 0.12, darkAmbient: 0.62,
  frame: { color: hexToLinear(0x02050c), z: 0.13 },
  rim: { plane: true, dir: KEY_PATCH.sun.dir, color: CYAN_L, gain: 0.8, width: 2, fg: false },
  areas: [
    { x: CENTER_X, y: CENTER_Y, w: 150, h: 92, color: CYAN_L, gain: 0.55, shape: 'pool', falloff: 0.72, onMaterial: 0.75, level: 1 },
  ],
  areaGlow: { color: CYAN_L, gain: 0.7, levels: [1, 0.55, 0.25], spread: 1, height: 110, wobble: 0.22 },
  // the candy world's overrides (colour world, key angle, haze, bloom, grade)
  ...ENV_REST,
  sky: SKY_A,
  ambient: AMBIENT_A,
  gi: GI_A,
  shafts: SHAFTS_AL,
  sun: SUN_AL,
  rim: { plane: true, dir: KEY_PATCH.sun.dir, color: KEY_L, width: 2, fg: false, ...RIM_A },
}, KEY_PATCH)));

const STYLE = {
  shadow: makeStyle({ z: Z.SURFACE - 0.012, occ: 0, shade: 'flat', mat: MAT.ink }),
  body: makeStyle({ z: Z.ACTOR, occ: 0, shade: 'round', mat: MAT.matte, outline: 0x2a0714 }),
  hero: makeStyle({ z: Z.ACTOR, occ: 0, shade: 'round', mat: MAT.matte }),
  enemy: makeStyle({ z: Z.ACTOR, occ: 0, shade: 'round', mat: MAT.matte, outline: 0x3a0a1a }),
  boss: makeStyle({ z: Z.ACTOR, occ: 0, shade: 'round', mat: MAT.matte, outline: 0xffe4e0 }),
  bolt: makeStyle({ z: Z.HERO, occ: 0, emis: 150, emisGI: 62, shade: 'round', mat: MAT.rune }),
  goldBolt: makeStyle({ z: Z.HERO, occ: 0, emis: 135, emisGI: 52, shade: 'round', mat: MAT.rune }),
  roseBolt: makeStyle({ z: Z.HERO, occ: 0, emis: 115, emisGI: 42, shade: 'round', mat: MAT.rune, outline: 0x2a0714 }),
  gem: makeStyle({ z: Z.HERO, occ: 0, emis: 105, emisGI: 42, shade: 'round', mat: MAT.rune }),
  prop: makeStyle({ z: Z.PROP, occ: 0, shade: 'round', mat: MAT.stone }),
};

const RAMP = { INK, STONE, SNOW, CYAN, GOLD, ROSE, BARK, VIOLET };

const hex = (v, fallback = 0xffffff) => {
  if (typeof v === 'number') return v & 0xffffff;
  if (typeof v === 'string' && v[0] === '#') return parseInt(v.slice(1), 16) & 0xffffff;
  return fallback;
};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const len2 = (x, y) => Math.sqrt(x * x + y * y) || 1;
const TAU = Math.PI * 2;

// ---- bubble-candy HUD: plum glass panels, frosting ink, strawberry accent ----------------
const SK = { panel: 0x3a1030, panelA: 0.66, chipA: 0.82, ink: 0xffe6f2, dim: 0xd8a0bc, accent: 0xff7aa8, gold: 0xffc84a, hi: 0xffffff };

/** Rounded (pill) rectangle out of UI rect rows - the UI batch only draws rects. */
function pill(ui, x, y, w, h, color, alpha, r = 3) {
  r = Math.max(0, Math.min(r, Math.floor(h / 2), Math.floor(w / 2)));
  if (r < 1) { ui.rect(x, y, w, h, color, alpha); return; }
  ui.rect(x + r, y, w - 2 * r, h, color, alpha);
  for (let i = 0; i < r; i++) {
    const inset = Math.round(r - Math.sqrt(Math.max(0, r * r - (r - i - 0.5) ** 2)));
    ui.rect(x + inset, y + i, w - 2 * inset, 1, color, alpha);
    ui.rect(x + inset, y + h - 1 - i, w - 2 * inset, 1, color, alpha);
  }
}

/** A chunky pixel heart for the HP candy (the UI batch draws rects only). */
function candyHeart(ui, x, y, color, alpha = 1) {
  const rows = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  for (let j = 0; j < rows.length; j++) {
    for (let i = 0; i < rows[j].length; i++) if (rows[j][i] === '#') ui.rect(x + i, y + j, 1, 1, color, alpha);
  }
}

/** A tiny strawberry with a leaf, used as the boss-bar badge. */
function candyBerry(ui, x, y) {
  ui.rect(x + 1, y, 3, 1, 0x5ff0d6, 1);
  ui.rect(x, y + 1, 5, 3, 0xff7a95, 1);
  ui.rect(x + 1, y + 4, 3, 2, 0xf06a86, 1);
  ui.rect(x + 2, y + 6, 1, 1, 0xb03050, 1);
  ui.rect(x + 1, y + 2, 1, 1, 0xffe4e0, 1);
}

// Presentation-layer names and one-line reads for the upgrade cards (the sim ships keys only).
const INFO = {
  knife: ['RIME KNIVES', 'Ice blades seek the nearest foe.'],
  halo: ['FROST HALO', 'Cold fire pulses around you.'],
  bolt: ['SKY BOLT', 'Lightning leaps through the pack.'],
  boomer: ['RIME BRAND', 'A blade that returns, cutting twice.'],
  orbit: ['ORBIT SHARDS', 'Shards circle you, grinding what closes.'],
  fire: ['CINDER SHOT', 'A firebolt blooms where it lands.'],
  missile: ['EMBER SWARM', 'Homing embers hunt the swarm.'],
  nova: ['FROST NOVA', 'A shock of cold knocks foes back.'],
  summon: ['WOLF PACK', 'A snow-wolf hunts at your side.'],
  beam: ['DAWN LANCE', 'A lance of light pierces the line.'],
  knifeX: ['GLACIAL EDGE', 'Five blades, thrown both ways.'],
  haloX: ['WINTER CROWN', 'A wide crown of slowing cold.'],
  boltX: ['STORM CHAIN', 'Every strike detonates thunder.'],
  boomerX: ['SOLSTICE BRAND', 'Three brands, relentless return.'],
  orbitX: ['RING OF SHARDS', 'Six shards in a crushing ring.'],
  fireX: ['PYRE VOLLEY', 'A volley of blooming fire.'],
  missileX: ['SWARMFIRE', 'Six embers, faster than flight.'],
  novaX: ['DEEP WINTER', 'A freezing shockwave. Winter answers.'],
  summonX: ['PACK ALPHA', 'Four wolves that dash and tear.'],
  beamX: ['DAWN BREAKS', 'Light in both directions at once.'],
  vigor: ['VIGOR', '+22 max health per rank.'],
  regen: ['THAW', 'Knit wounds over time.'],
  swift: ['SWIFTNESS', 'Move faster through the snow.'],
  haste: ['HASTE', 'Weapons recover faster.'],
  magnet: ['MAGNETISM', 'Gems and gold pull from further.'],
  focus: ['FOCUS', 'Sharper strikes — more critical hits.'],
  armor: ['RIMEPLATE', 'Cold steel skin — less damage taken.'],
  'curse.glass': ['GLASS HEART', '+35% damage, but a thinner body.'],
  'curse.hunger': ['HUNGER', '+30% experience, but health drains.'],
  repair: ['MEND', 'The ring knits your wounds — heal 40%.'],
};
const infoOf = (key) => INFO[key] || [key.toUpperCase(), ''];

// Sparse polar-night bed: a bowed drone, cold pad swells and a few high bell shards on a 24 s loop.
// Gains are deliberately low — it sits under the wind bed and the combat sfx, never ahead of them.
const SCORE = createScore({
  loop: 24,
  cues: [
    { at: 0.2, note: 'bowed', n: 'D2', len: 9, gain: 0.1 },
    { at: 12.2, note: 'bowed', n: 'A1', len: 9, gain: 0.09 },
    { at: 2.0, note: 'pad', n: 'D3', len: 6, gain: 0.05 },
    { at: 2.12, note: 'pad', n: 'A3', len: 6, gain: 0.042 },
    { at: 14.0, note: 'pad', n: 'F3', len: 6, gain: 0.046 },
    { at: 14.12, note: 'pad', n: 'C4', len: 6, gain: 0.038 },
    { at: 6.5, note: 'bell', n: 'A4', len: 1.4, gain: 0.055, vary: 0.12 },
    { at: 15.8, note: 'bell', n: 'E5', len: 1.6, gain: 0.048, vary: 0.12 },
    { at: 21.9, note: 'bell', n: 'D5', len: 1.8, gain: 0.05, vary: 0.12 },
  ],
});

function createWaveScene(app) {
  const demo = !!app.param('demo', false);
  const cam = createCamera({ viewW: W, viewH: H, seed: app.seed });
  const target = { x: CENTER_X - 13, y: CENTER_Y - 13, w: 26, h: 26, vx: 0, vy: 0, onGround: true, camAnchored: true };
  const sim = createSim({ seed: app.seed % 1000000, extended: true, diff: 'normal' });
  const wind = createWind({ x: 5, gust: 8, seed: app.seed });
  const life = createLife({ wind, events: app.events, view: [W, H], seed: app.seed, layers: STACK.layers });
  /** @type {any} */ let baked = null;
  /** @type {any} */ let snow = null;
  /** @type {any} */ let windLoop = null;
  let runSeed = app.seed % 1000000;
  let dragX = -1, dragY = -1, dragOn = false;
  let upgradeSel = 0;
  let stepClock = 0, stepSide = 1;
  const prints = [];
  let bannerT = -99, bannerText = '';
  let upgradeAge = 0;
  let endAge = 0;
  let paused = false;
  let restarted = 0;
  let lastMode = 'idle';
  // Display-only UI animation state (combo / fever / number pops). The sim never reads it.
  let uiPrevKills = -1, uiPrevScore = -1, uiCombo = 0, uiComboT = -9, uiScorePopT = -9;
  const uiKillLog = [];

  function startRun(seed = runSeed) {
    runSeed = seed >>> 0;
    sim.start(runSeed);
    upgradeSel = 0;
    upgradeAge = 0;
    endAge = 0;
    paused = false;
    lastMode = sim.state.mode;
    target.x = sim.state.player.x - 13;
    target.y = sim.state.player.y - 13;
    target.vx = target.vy = 0;
    prints.length = 0;
    uiPrevKills = -1; uiPrevScore = -1; uiCombo = 0; uiComboT = -9; uiScorePopT = -9;
    uiKillLog.length = 0;
    cam.setScene({ pxW: WORLD_W, pxH: WORLD_H });
    cam.snap(target);
  }

  function axesFromInput(input) {
    let x = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0) + (input.stickX || 0);
    let y = (input.down('down') ? 1 : 0) - (input.down('up') ? 1 : 0) + (input.stickY || 0);
    if (input.pointer.pressed) { dragOn = true; dragX = input.pointer.x; dragY = input.pointer.y; }
    if (input.pointer.released) dragOn = false;
    if (dragOn && input.pointer.down) {
      const dx = input.pointer.x - dragX, dy = input.pointer.y - dragY;
      const d = len2(dx, dy);
      if (d > 7) {
        const k = Math.min(1, (d - 7) / 38);
        x += (dx / d) * k; y += (dy / d) * k;
      }
    }
    const m = len2(x, y);
    if (m > 1) { x /= m; y /= m; }
    return [x, y];
  }

  function demoAxes() {
    const p = sim.state.player;
    const a = sim.state.time * 0.52 + 1.1;
    const tx = CENTER_X + Math.cos(a) * 178;
    const ty = CENTER_Y + Math.sin(a) * 268;
    let x = tx - p.x, y = ty - p.y;
    const d0 = len2(x, y);
    if (d0 < 22) { x = -Math.sin(a); y = Math.cos(a); }
    else { x /= d0; y /= d0; }
    let nx = 0, ny = 0, near = 0;
    for (const e of sim.state.enemies) {
      if (e.dead) continue;
      const dx = p.x - e.x, dy = p.y - e.y, d2 = dx * dx + dy * dy;
      if (d2 < 112 * 112) { const d = Math.sqrt(d2) || 1; nx += dx / d * (1 - d / 112); ny += dy / d * (1 - d / 112); near++; }
    }
    if (near) { x += nx * 2.4; y += ny * 2.4; }
    const m = len2(x, y);
    return [x / m, y / m];
  }

  function constrainToRink(ax, ay) {
    const p = sim.state.player;
    const nx = (p.x - CENTER_X) / 340, ny = (p.y - CENTER_Y) / 496;
    const q = nx * nx + ny * ny;
    if (q < 0.86) return [ax, ay];
    let ox = nx / 340, oy = ny / 496;
    const om = len2(ox, oy); ox /= om; oy /= om;
    const out = ax * ox + ay * oy;
    if (out > 0) {
      const cut = q > 0.99 ? 1 : 0.68;
      ax -= ox * out * cut; ay -= oy * out * cut;
    }
    if (q > 1) { ax -= ox * 0.62; ay -= oy * 0.62; }
    const m = len2(ax, ay);
    return m > 1 ? [ax / m, ay / m] : [ax, ay];
  }

  function stepSim(dt, input, forceDemo = false) {
    if (paused) return;
    let ax = 0, ay = 0;
    if (sim.state.mode === 'play') {
      if (demo || forceDemo) {
        const v = botInput(sim.state);
        ax = v.x; ay = v.y;
        if (!sim.state.enemies.length) [ax, ay] = demoAxes();
      } else [ax, ay] = axesFromInput(input);
      [ax, ay] = constrainToRink(ax, ay);
    } else {
      dragOn = false;
    }
    sim.setInput(ax, ay);
    sim.step(dt);
    const p = sim.state.player;
    target.x = p.x - 13; target.y = p.y - 13;
    target.vx = p.vx; target.vy = p.vy;
    cam.update(dt, target);
    life.actor(target, p.vx, p.vy);
    life.update(dt, cam);
    // footprints: a step every 90 ms of real movement, alternating left/right of the heading.
    const spd = Math.hypot(p.vx, p.vy);
    if (spd > 30 && sim.state.mode === 'play') {
      stepClock += dt;
      if (stepClock >= 0.09) {
        stepClock = 0; stepSide = -stepSide;
        const ux = p.vx / spd, uy = p.vy / spd, nx = -uy, ny = ux;
        if (prints.length >= 56) prints.shift();
        prints.push({
          x: p.x + nx * 2.6 * stepSide - ux * 2, y: p.y + ny * 2.6 * stepSide - uy * 2 + 5,
          a: Math.atan2(uy, ux), t: sim.state.time, seed: prints.length % 3,
        });
      }
    } else stepClock = 0.06;
  }

  function wireAudio() {
    if (!app.audio) return;
    const play = (id, gain = 1, pitch = 1) => app.audio.play(id, { gain, pitch });
    sim.on('knife', () => play('whoosh', 0.32, 1.25));
    sim.on('boom', () => play('whoosh', 0.35, 0.9));
    sim.on('fire', () => play('ignite', 0.35, 1.1));
    sim.on('bolt', () => play('hit', 0.28, 1.55));
    sim.on('missile', () => play('whoosh', 0.34, 1.4));
    sim.on('nova', () => play('explosion', 0.32, 1.3));
    sim.on('beam', () => play('explosion', 0.28, 1.8));
    sim.on('explode', () => play('explosion', 0.34, 1));
    sim.on('hit', () => { play('hit', 0.34, 1); cam.addTrauma(0.12); });
    sim.on('hurt', () => { play('hurt', 0.48, 1); cam.addTrauma(0.42); });
    sim.on('pickup', () => play('pickup', 0.28, 1.2));
    sim.on('coin', () => play('pickup', 0.24, 1.55));
    sim.on('levelUp', () => play('ui_select', 0.38, 1.15));
    sim.on('upgradeOpen', () => play('ui_open', 0.34, 1));
    sim.on('upgradePick', () => play('ui_select', 0.34, 1));
    sim.on('evolve', () => play('ignite', 0.45, 0.75));
    sim.on('bossWarn', () => { play('growl', 0.42, 0.8); cam.addTrauma(0.35); });
    sim.on('boss', () => { play('growl', 0.5, 0.65); cam.addTrauma(0.7); });
    sim.on('bossTell', () => play('error', 0.28, 0.75));
    sim.on('bossDown', () => { play('explosion', 0.48, 0.75); cam.addTrauma(0.6); });
    sim.on('die', () => { play('death', 0.52, 1); cam.addTrauma(0.8); });
    sim.on('win', () => play('pickup', 0.55, 0.75));
    sim.on('waveClear', () => play('ui_tick', 0.2, 0.9));
  }
  wireAudio();
  sim.on('waveStart', () => {
    if (sim.state.wave > 1 && !sim.state.bossWarning) { bannerT = sim.state.time; bannerText = `WAVE ${sim.state.wave}`; }
  });

  function drawShadows(b) {
    b.style(STYLE.shadow);
    // footprints first: they sit under every actor. Older prints shrink away instead of fading
    // (the batch is solid-colour: a smaller ellipse is the cheap dissolve).
    const now = sim.state.time;
    for (const fp of prints) {
      const age = now - fp.t;
      if (age > 7) continue;
      const k = age < 5 ? 1 : (7 - age) / 2;
      const ca = Math.cos(fp.a), sa = Math.sin(fp.a);
      b.ellipse(fp.x, fp.y, 2.1 * k + 0.4, 1.15 * k + 0.3, fp.a, fp.seed ? 0x3a0a1a : 0x2a0714);
      void ca; void sa;
    }
    for (const e of sim.state.enemies) {
      if (e.dead) continue;
      b.ellipse(e.x, e.y + e.r * 0.62, e.r * 0.9, e.r * 0.34, 0, 0x120616);
    }
    const p = sim.state.player;
    b.ellipse(p.x, p.y + 10, 12, 4, 0, 0x120616);
  }

  function drawPickups(b, fx) {
    for (const g of sim.state.gems) {
      b.style(STYLE.gem);
      drawGem(b, fx, g, RAMP);
    }
    for (const c of sim.state.coins) {
      b.style(STYLE.goldBolt);
      drawCoin(b, fx, c, RAMP);
    }
  }

  function drawEnemy(b, fx, e) {
    drawEnemyArt(b, fx, e, sim.state.player, { enemy: STYLE.enemy, boss: STYLE.boss }, RAMP, e.flash > 0);
  }

  function drawWeaponFields(b, fx) {
    const p = sim.state.player;
    for (const it of sim.state.inventory) {
      if (it.type !== 'weapon') continue;
      const def = C.weaponByKey[it.key];
      if (!def) continue;
      const st = def.levels[Math.min(it.level, def.levels.length) - 1];
      if (def.kind === 'aura') {
        const pulse = 0.5 + 0.5 * Math.sin(sim.state.time * 5.2);
        fx.ring(p.x, p.y, st.radius, 2.5, hex(def.color, CYAN[3]), 0.09 + pulse * 0.07, 0.88);
        fx.ring(p.x, p.y, st.radius * (0.72 + pulse * 0.08), 1.5, hex(def.color, CYAN[3]), 0.05, 0.88);
      } else if (def.kind === 'orbit') {
        const n = st.blades, base = sim.state.orbitAngle;
        b.style(STYLE.roseBolt);
        for (let k = 0; k < n; k++) {
          const a = base + (k / n) * Math.PI * 2;
          const x = p.x + Math.cos(a) * st.radius, y = p.y + Math.sin(a) * st.radius;
          drawOrbitShard(b, fx, x, y, a, RAMP);
        }
      }
    }
  }

  function drawProjectiles(b, fx) {
    for (const bl of sim.state.pbullets) {
      const sp = len2(bl.vx, bl.vy), ux = bl.vx / sp, uy = bl.vy / sp;
      drawShot(b, fx, bl, ux, uy, { bolt: STYLE.bolt, gold: STYLE.goldBolt, rose: STYLE.roseBolt }, RAMP);
    }
    for (const eb of sim.state.ebullets) drawEnemyShot(b, fx, eb, { rose: STYLE.gem }, RAMP);
    for (const m of sim.state.minions) drawMinion(b, fx, m, { gem: STYLE.gem }, RAMP);
  }

  function drawPlayer(b, fx) {
    const p = sim.state.player;
    const moving = Math.abs(p.vx) + Math.abs(p.vy) > 4;
    const bob = moving ? Math.sin(sim.state.time * 13) * 1.2 : Math.sin(sim.state.time * 3) * 0.5;
    const fx0 = p.faceX || 0, fy0 = p.faceY || -1;
    const lx = p.x + fx0 * 2 - fy0 * 7;
    const ly = p.y + fy0 * 2 + fx0 * 7 + 5;
    const spd = Math.hypot(p.vx, p.vy);
    if (spd > 12) {
      // a sugar-dust trail behind the run, in whole px
      b.style(STYLE.roseBolt);
      const bx = -p.vx / spd, by = -p.vy / spd;
      b.tri(p.x + bx * 5 - by * 5, p.y + by * 5 + bx * 5 + bob,
        p.x + bx * 5 + by * 5, p.y + by * 5 - bx * 5 + bob,
        p.x + bx * 14, p.y + by * 14 + bob, ROSE[1]);
    }
    drawHero(b, fx, p, bob, { hero: STYLE.hero }, RAMP);
    // the heart lantern on its stick: the readability anchor and the moving light source.
    b.style(STYLE.goldBolt);
    b.line(p.x + fx0 * 3, p.y - 1 + bob, lx, ly, 1, GOLD[2]);
    drawLantern(b, fx, lx, ly, { gold: STYLE.goldBolt }, RAMP);
  }

  function drawFxLayer(fx) {
    fx.style({ blend: 'add', lit: false, gain: 1, z: 0, air: false, absorb: 1 });
    for (const bt of sim.state.bolts) {
      const a = Math.max(0, bt.life / bt.max);
      fx.line(bt.x1, bt.y1, bt.x2, bt.y2, Math.max(1, (bt.w || 4) * a), hex(bt.col, 0x9fd0ff), 0.65 * a);
      fx.line(bt.x1, bt.y1, bt.x2, bt.y2, 1, 0xffffff, 0.65 * a);
    }
    for (const rg of sim.state.rings) {
      const a = Math.max(0, rg.life / rg.max);
      fx.ring(rg.x, rg.y, rg.r, 2 + 5 * a, hex(rg.color, 0x9fe0ff), 0.55 * a, 0.82);
    }
    fx.style({ blend: 'add', lit: false, gain: 1, z: 0, air: false, absorb: 1 });
    for (const pt of sim.state.particles) {
      const a = Math.max(0, pt.life / pt.max);
      fx.circle(pt.x, pt.y, Math.max(1, pt.r * a), hex(pt.color, ROSE[3]), 0.55 * a);
    }
  }

  function cardGeom(i) {
    return { x: 54, y: 292 + i * 112, w: W - 108, h: 94 };
  }

  function handleMetaInput(input) {
    if (input.pressed('pause')) {
      paused = !paused;
      input.consume('pause');
      return;
    }
    if (paused) return;
    if (sim.state.mode === 'upgrade') {
      const n = sim.state.offers.length;
      if (input.pressed('up') || input.pressed('left')) { upgradeSel = (upgradeSel + n - 1) % n; input.consume('up'); input.consume('left'); app.audio?.play('ui_move', { gain: 0.22 }); }
      if (input.pressed('down') || input.pressed('right')) { upgradeSel = (upgradeSel + 1) % n; input.consume('down'); input.consume('right'); app.audio?.play('ui_move', { gain: 0.22 }); }
      upgradeSel = clamp(upgradeSel, 0, Math.max(0, n - 1));
      let pick = -1;
      if (input.pressed('confirm') || input.pressed('primary') || input.pressed('interact')) pick = upgradeSel;
      if (input.pointer.pressed) {
        for (let i = 0; i < n; i++) {
          const r = cardGeom(i);
          if (input.pointer.x >= r.x && input.pointer.x < r.x + r.w && input.pointer.y >= r.y && input.pointer.y < r.y + r.h) pick = i;
        }
      }
      if (pick >= 0) {
        const r = sim.chooseUpgrade(pick);
        if (!r.ok) app.audio?.play('error', { gain: 0.24 });
        upgradeSel = 0;
        input.consume('confirm'); input.consume('primary'); input.consume('interact');
      }
    } else if (sim.state.mode === 'dead' || sim.state.mode === 'win') {
      if (input.pressed('confirm') || input.pressed('primary') || input.pointer.pressed) {
        restarted++;
        startRun((runSeed + restarted * 7919) % 1000000);
        input.consume('confirm'); input.consume('primary');
      }
    }
  }

  const scene = {
    name: 'wave',
    camera: cam,
    score: SCORE,
    enter() {
      baked = bakeScene({
        seed: 20261220,
        view: [W, H], size: [WORLD_W, WORLD_H],
        layers: STACK.layers,
        stages: createArenaStages(),
      });
      app.renderer.setEnvironment(ENV);
      app.renderer.preloadPalette('wave2');
      app.setLayers(baked);
      snow = life.add(createWeather(null, {
        kind: 'snow', density: 0.85, view: [W, H], seed: app.seed + 500,
        sheets: [
          { parallax: 1, share: 0.48, z: 0 },
          { parallax: 0.62, share: 0.34, z: 0.62 },
          { parallax: 0.34, share: 0.18, z: 0.88 },
        ],
        colors: [SNOW[2], SNOW[3], SNOW[4]], lit: true, actors: false,
      }));
      startRun(runSeed);
      // ?ff=<seconds> fast-forwards the sim before the first frame: deep-wave measurement and review
      // without waiting through the early game in real time. Demo autopilot drives the fast-forward too.
      const godMode = !!app.param('god', 0);
      if (godMode) sim.setInvincible(true);   // review/verification helper: reach late waves deterministically
      const ff = Number(app.param('ff', 0) || 0);
      if (ff > 0) {
        const n = Math.min(60 * 900, Math.round(ff / STEP));
        for (let i = 0; i < n; i++) {
          stepSim(STEP, app.input);
          if (demo && sim.state.mode === 'upgrade') sim.chooseUpgrade(0);
          if (demo && !godMode && (sim.state.mode === 'dead' || sim.state.mode === 'win')) startRun(runSeed);
        }
      }
      if (app.audio && !windLoop) windLoop = app.audio.loop('wind', { gain: 0.16 });
    },
    update(dt, app) {
      const input = app.input;
      handleMetaInput(input);
      stepSim(dt, input);
      if (sim.state.mode !== lastMode) {
        lastMode = sim.state.mode;
        if (lastMode === 'upgrade') { upgradeSel = 0; upgradeAge = 0; }
        if (lastMode === 'dead' || lastMode === 'win') endAge = 0;
      }
      if (demo && sim.state.mode === 'upgrade' && ++upgradeAge > 24) {
        sim.chooseUpgrade(0);
        upgradeAge = 0;
      }
      if (demo && (sim.state.mode === 'dead' || sim.state.mode === 'win') && ++endAge > 90) {
        startRun(runSeed);
      }
    },
    render(r) {
      const b = r.batch, fx = r.fx;
      drawShadows(b);
      drawPickups(b, fx);
      drawWeaponFields(b, fx);
      for (const e of sim.state.enemies) if (!e.dead) drawEnemy(b, fx, e);
      drawProjectiles(b, fx);
      drawPlayer(b, fx);
      drawFxLayer(fx);
      if (app.fx) life.drawFx(fx);
      const pl = sim.state.player, pfX = pl.faceX || 0, pfY = pl.faceY || 0;
      r.addLight({ x: pl.x + pfX * 2 - pfY * 7, y: pl.y + pfY * 2 + pfX * 7 + 5, color: GOLD_L, intensity: 0.56, radius: 38, kind: 'point', soft: true, aspect: 0.82, important: true, name: 'lantern' });
      r.addLight({ x: CENTER_X, y: CENTER_Y, color: CYAN_L, intensity: 0.78, radius: 128, kind: 'glow', soft: true, aspect: 0.62, gi: 0.35, important: true, name: 'rune-well' });
    },
    drawUi(ui) {
      const hud = hudSnapshot(sim.state);
      const now = sim.state.time;
      // ---- display-only combo / fever / pop bookkeeping (never touches the sim) ----
      // Combo = kills in a sliding 2.5 s window, so it rises in a fight and melts away after it.
      if (uiPrevKills < 0) uiPrevKills = hud.kills;
      else if (hud.kills < uiPrevKills) { uiPrevKills = hud.kills; uiKillLog.length = 0; }
      else if (hud.kills > uiPrevKills) { uiKillLog.push([now, hud.kills - uiPrevKills]); uiPrevKills = hud.kills; }
      while (uiKillLog.length && now - uiKillLog[0][0] > 2.5) uiKillLog.shift();
      if (hud.kills > 0 && uiKillLog.length) { uiCombo = 0; for (const k of uiKillLog) uiCombo += k[1]; uiComboT = uiKillLog[uiKillLog.length - 1][0]; }
      else uiCombo = 0;
      if (hud.score !== uiPrevScore) { uiPrevScore = hud.score; uiScorePopT = now; }
      const fever = uiCombo >= 8;
      const pop = (t0, dur) => { const k = (now - t0) / dur; return k >= 0 && k < 1 ? Math.sin(k * Math.PI) : 0; };
      const scorePop = pop(uiScorePopT, 0.30);
      const comboPop = pop(uiComboT, 0.30);
      const feverPulse = fever ? 0.5 + 0.5 * Math.sin(now * 7) : 0;
      const F_BIG = font.scaleFont(font.FONT_BOLD, 2);
      const F_HERO = font.scaleFont(font.FONT_BOLD, 3);
      const hpFrac = clamp(hud.hp / hud.maxHp, 0, 1);
      const hurt = hpFrac < 0.28;

      // ---- top candy HUD: ribbon, frosting drip, fat heart HP, wave, clock ----
      ui.rect(0, 0, W, 8, SK.panel, SK.panelA);
      pill(ui, 0, 1, Math.max(8, Math.round(W * hud.xpFrac)), 6, SK.accent, 0.95, 2);
      for (let i = 0; i < 8; i++) ui.rect(8 + i * 52, 2, 2, 4, SK.hi, 0.4);
      for (let i = 0; i < 21; i++) {
        const x = i * 20;
        ui.rect(x, 8, 20, 1, 0xffe4e0, 0.4);
        ui.rect(x + 3, 9, 14, 1, 0xffe4e0, 0.24);
      }
      pill(ui, 8, 15, 140, 21, SK.panel, SK.panelA, 7);
      pill(ui, 12, 19, 132, 13, 0xffffff, 0.3, 5);
      pill(ui, 12, 19, Math.round(132 * hpFrac), 13, hurt ? 0xff5a7a : SK.accent, 1, 5);
      candyHeart(ui, 18, 22, SK.ink);
      font.draw(ui, `${Math.ceil(hud.hp)}`, 58, 22, { font: font.FONT_BOLD, color: SK.ink, shadow: SK.panel });
      pill(ui, 154, 15, 152, 17, SK.panel, SK.panelA, 6);
      font.draw(ui, `WAVE ${hud.wave}${hud.endless ? '+' : ''}/${hud.waveTotal}`, 162, 18, { font: font.FONT_BOLD, color: SK.ink });
      pill(ui, W - 72, 15, 64, 17, SK.panel, SK.panelA, 6);
      font.draw(ui, hud.timeText, W - 12, 18, { font: font.FONT_BOLD, color: SK.accent, align: 'right' });

      // ---- run cluster + the big score (pops on change, burns during fever) ----
      font.draw(ui, `LV ${hud.level}  K ${hud.kills}  G ${hud.gold}`, 12, 44, { font: font.FONT_TINY, color: SK.ink, shadow: SK.panel });
      const big = scorePop > 0.45;
      font.draw(ui, `${hud.score}`, W - 12, 38 - (big ? 2 : 0), {
        font: big ? F_HERO : F_BIG, color: fever ? (feverPulse > 0.5 ? 0xfff0b8 : SK.gold) : SK.gold,
        align: 'right', outline: SK.panel, shadow: SK.panel,
      });
      if (fever) {
        for (let i = 0; i < 8; i++) {
          const a = now * 2.6 + i * TAU / 8;
          ui.rect(Math.round(W - 34 + Math.cos(a) * 30) - 1, Math.round(46 + Math.sin(a) * 16), 2, 2, i % 2 ? 0xffe4e0 : 0xffd76b, 0.9);
        }
      }
      if (uiCombo > 1) {
        const hot = comboPop > 0.4;
        font.draw(ui, `COMBO ×${uiCombo}`, W - 12, 58, {
          font: hot ? F_BIG : font.FONT_TINY, color: hot ? 0xffffff : SK.accent, align: 'right', outline: SK.panel,
        });
      }
      if (fever) {
        const bw = 128 + Math.round(feverPulse * 8), by = 74;
        pill(ui, W / 2 - bw / 2, by, bw, 20, 0xff7aa8, 0.92, 7);
        pill(ui, W / 2 - bw / 2 + 4, by + 3, bw - 8, 4, 0xffffff, 0.45, 2);
        font.draw(ui, 'FEVER!', W / 2, by + 3, { font: F_BIG, color: 0xfff0b8, align: 'center', outline: SK.panel });
        for (let i = 0; i < 6; i++) {
          const a = now * 3 + i * TAU / 6;
          ui.rect(Math.round(W / 2 + Math.cos(a) * (bw / 2 + 9)), Math.round(by + 10 + Math.sin(a) * 13), 2, 2, i % 2 ? 0xffe4e0 : 0xffd76b, 0.9);
        }
      }

      // ---- inventory: round candy bubbles with a level bonbon ----
      for (let i = 0; i < hud.inventory.length && i < 8; i++) {
        const it = hud.inventory[i], x = 12 + i * 25;
        pill(ui, x, 48, 21, 19, SK.panel, SK.chipA, 6);
        pill(ui, x + 3, 51, 15, 2, it.type === 'weapon' ? SK.accent : SK.gold, 0.95, 1);
        font.draw(ui, it.key.slice(0, 3).toUpperCase(), x + 10, 54, { font: font.FONT_TINY, color: SK.ink, align: 'center' });
        pill(ui, x + 11, 59, 8, 7, SK.panel, 0.9, 3);
        font.draw(ui, `${it.level}`, x + 17, 60, { font: font.FONT_TINY, color: SK.gold, align: 'right' });
      }

      // ---- boss: a big candy pillow with strawberry badges, beating when low ----
      if (hud.boss) {
        const low = hud.boss.frac < 0.3;
        const beat = low ? 0.5 + 0.5 * Math.sin(now * 9) : 0;
        pill(ui, 60, H - 39, W - 120, 21, SK.panel, SK.panelA, 8);
        pill(ui, 64, H - 35, W - 128, 13, 0xffffff, 0.28, 5);
        pill(ui, 64, H - 35, Math.round((W - 128) * hud.boss.frac), 13, low ? (beat > 0.5 ? 0xff5a7a : SK.accent) : SK.accent, 1, 5);
        candyBerry(ui, 48, H - 36);
        candyBerry(ui, W - 55, H - 36);
        font.draw(ui, `♥ ${hud.boss.kind.toUpperCase()} ♥`, W / 2, H - 55, { font: font.FONT_BOLD, color: SK.accent, align: 'center', outline: SK.panel });
      }
      if (hud.bossWarning > 0 && sim.state.mode === 'play') {
        const pulse = 0.5 + 0.5 * Math.sin(now * 10);
        pill(ui, W / 2 - 130, 108, 260, 14, 0x3a1030, 0.55 + pulse * 0.25, 6);
        font.draw(ui, 'SOMETHING CROSSES THE TREE LINE', W / 2, 111, { font: font.FONT_TINY, color: pulse > 0.5 ? 0xffe4e0 : UI.rose, align: 'center' });
      }

      // Damage floaters are world-space text projected through the camera, but drawn in the stable UI layer.
      const camX = cam.x, camY = cam.y;
      for (const f of sim.state.floaters) {
        const a = clamp(f.life / f.max, 0, 1);
        font.draw(ui, f.text, f.x - camX, f.y - camY - 14, {
          font: f.crit ? font.FONT_BOLD : font.FONT_TINY,
          color: hex(f.color, f.crit ? UI.gold : UI.ink), align: 'center', outline: SK.panel,
        });
        void a;
      }
      if (sim.state.time < 4 && sim.state.mode === 'play') {
        pill(ui, W / 2 - 92, H - 92, 184, 15, SK.panel, 0.55, 6);
        font.draw(ui, 'DRAG OR WASD — SURVIVE THE WAVES', W / 2, H - 89, { font: font.FONT_TINY, color: SK.ink, align: 'center' });
      }
      if (sim.state.mode === 'play' && bannerText) {
        const ba = sim.state.time - bannerT;
        if (ba < 1.9) {
          font.draw(ui, bannerText, W / 2, 188, { font: F_BIG, color: ba < 1.1 ? SK.accent : SK.dim, align: 'center', outline: SK.panel });
        }
      }

      // ---- upgrade cards: candy bonbons, the selected one lifts and sparkles ----
      if (sim.state.mode === 'upgrade') {
        ui.rect(0, 0, W, H, 0x1e0a24, 0.55);
        pill(ui, W / 2 - 84, 226, 168, 22, 0xff7aa8, 0.95, 8);
        font.draw(ui, 'THE RING OFFERS', W / 2, 230, { font: F_BIG, color: 0xfff0b8, align: 'center', outline: SK.panel });
        font.draw(ui, 'choose one', W / 2, 252, { font: font.FONT_TINY, color: 0xffe4e0, align: 'center', shadow: SK.panel });
        for (let i = 0; i < sim.state.offers.length; i++) {
          const r = cardGeom(i), c = sim.state.offers[i], sel = i === upgradeSel;
          const y = r.y + (sel ? -2 : 0);
          pill(ui, r.x, y, r.w, r.h, sel ? 0x4a1840 : SK.panel, 0.96, 8);
          pill(ui, r.x, y, 4, r.h, sel ? SK.gold : SK.accent, 1, 2);
          if (sel) for (let k = 0; k < 5; k++) ui.rect(r.x + 18 + k * 54, y + 4, 2, 2, k % 2 ? 0xffe4e0 : 0xffd76b, 0.9);
          const bc = c.type === 'weapon' ? SK.accent : c.type === 'curse' ? 0xff5a7a : SK.gold;
          ui.rect(r.x + 13, y + 15, 28, 28, bc, 0.92);
          ui.rect(r.x + 16, y + 18, 22, 6, 0xffffff, 0.35);
          const info = infoOf(c.key);
          font.draw(ui, info[0].slice(0, 2), r.x + 27, y + 24, { font: font.FONT_BOLD, color: SK.panel, align: 'center' });
          font.draw(ui, info[0], r.x + 50, y + 13, { font: font.FONT_UI, color: sel ? SK.gold : SK.ink });
          font.draw(ui, `${c.type === 'evolve' ? 'EVOLVE · ' + c.base.toUpperCase() : c.type.toUpperCase()}${c.isNew ? ' · NEW' : ' · LV ' + (c.level + 1)}`, r.x + 50, y + 31, { font: font.FONT_TINY, color: c.type === 'curse' ? 0xff5a7a : c.type === 'evolve' ? SK.gold : SK.dim });
          font.draw(ui, info[1], r.x + 50, y + 47, { font: font.FONT_TINY, color: c.type === 'curse' ? 0xff5a7a : SK.ink });
          if (sel) pill(ui, r.x + r.w - 72, y + r.h - 22, 62, 13, SK.gold, 0.95, 4);
          font.draw(ui, sel ? 'CONFIRM' : '', r.x + r.w - 41, y + r.h - 19, { font: font.FONT_TINY, color: SK.panel, align: 'center' });
        }
      }

      if (paused) {
        ui.rect(0, 0, W, H, 0x1e0a24, 0.55);
        pill(ui, W / 2 - 74, H / 2 - 32, 148, 52, SK.panel, 0.95, 10);
        font.draw(ui, 'PAUSED', W / 2, H / 2 - 24, { font: F_BIG, color: SK.ink, align: 'center', outline: SK.panel });
        font.draw(ui, 'P / ESC TO RESUME', W / 2, H / 2 + 2, { font: font.FONT_TINY, color: SK.dim, align: 'center' });
      }
      if (sim.state.mode === 'dead' || sim.state.mode === 'win') {
        const win = sim.state.mode === 'win';
        ui.rect(0, 0, W, H, 0x1e0a24, 0.6);
        pill(ui, 54, 280, W - 108, 128, SK.panel, 0.94, 12);
        pill(ui, 54, 280, W - 108, 5, win ? 0x5ff0d6 : 0xff7a95, 1, 2);
        font.draw(ui, win ? 'DAWN HOLDS' : 'THE SNOW TAKES YOU', W / 2, 300, { font: F_BIG, color: win ? SK.accent : 0xffe4e0, align: 'center', outline: SK.panel });
        font.draw(ui, `time ${hud.timeText}   wave ${hud.wave}`, W / 2, 330, { font: font.FONT_UI, color: SK.ink, align: 'center' });
        font.draw(ui, `kills ${hud.kills}   level ${hud.level}   score ${hud.score}`, W / 2, 350, { font: font.FONT_TINY, color: SK.dim, align: 'center' });
        pill(ui, W / 2 - 82, 430, 164, 48, 0xff7aa8, 0.98, 12);
        pill(ui, W / 2 - 82, 430, 164, 6, 0xffffff, 0.35, 3);
        font.draw(ui, 'RUN AGAIN', W / 2, 444, { font: F_BIG, color: 0xfff0b8, align: 'center', outline: SK.panel });
        font.draw(ui, 'tap / confirm', W / 2, 464, { font: font.FONT_TINY, color: 0xffe4e0, align: 'center' });
      }
    },
    inspect() {
      const p = sim.state.player, hud = hudSnapshot(sim.state);
      return {
        mode: sim.state.mode, x: Math.round(p.x), y: Math.round(p.y), hp: Math.round(p.hp), wave: sim.state.wave,
        time: Math.round(sim.state.time * 100) / 100, enemies: sim.state.enemies.length, pbullets: sim.state.pbullets.length,
        score: hud.score, level: sim.state.level, seed: sim.state.seed, demo, paused,
        camX: Math.round(cam.x), camY: Math.round(cam.y), bakeMs: baked ? Math.round(baked.stats.ms.total) : 0,
        warnings: baked ? baked.stats.warnings.length : 0, life: { ...life.stats },
      };
    },
    boxes() {
      const p = sim.state.player;
      const out = [{ name: 'hero', role: 'hero', state: p.moving > 0.1 ? 'run' : 'idle', x: p.x - 12, y: p.y - 18, w: 24, h: 30 }];
      for (let i = 0; i < Math.min(4, sim.state.enemies.length); i++) {
        const e = sim.state.enemies[i];
        if (!e.dead) out.push({ name: `enemy${i}`, x: e.x - e.r, y: e.y - e.r, w: e.r * 2, h: e.r * 2 });
      }
      return out;
    },
    time(t) {
      startRun(runSeed);
      const n = Math.max(0, Math.round(t / STEP));
      for (let i = 0; i < n; i++) {
        stepSim(STEP, app.input, demo);
        if (demo && sim.state.mode === 'upgrade') sim.chooseUpgrade(0);
      }
    },
  };
  return scene;
}

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
const app = await createApp({
  canvas, width: W, height: H, seed: 20261220,
  scenes: { wave: createWaveScene }, initial: 'wave',
  input: { preset: { ...INPUT_PRESETS.topdown, keys: { ...INPUT_PRESETS.topdown.keys, KeyP: ['pause'] } } },
  rendererOptions: { depth: STACK.depth, quality: 'med' },
  audio: {
    manifest: { music: {}, ambience: {}, sfx: {}, scenes: {} },
    storageKey: 'wave2.audio', trace: true,
  },
});
const page = /** @type {any} */ (globalThis).__px;
if (page) {
  page.life = () => null;
  page.lights2 = () => [];
}
if (app.renderer && !app.param('q', '') && typeof app.renderer.setAutoQuality === 'function') app.renderer.setAutoQuality({ ceil: 'med' });
app.start();
canvas.focus();
