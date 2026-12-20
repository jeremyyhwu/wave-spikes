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
import { C } from './src/game/config.js';
import { createSim } from './src/game/sim.js';
import { hudSnapshot } from './src/game/hud.js';
import { botInput } from './src/game/bot.js';

const W = VIEW_W, H = VIEW_H;
setFrame(W, H);

// The pure sim is arena-size agnostic; the spike's pixelcore world is the arena it plays in.
C.ARENA.w = WORLD_W;
C.ARENA.h = WORLD_H;

const CYAN_L = hexToLinear(0x69e8d4);
const GOLD_L = hexToLinear(0xffc85c);
const BLUE_L = hexToLinear(0x5b8dff);
const ROSE_L = hexToLinear(0xe05870);
const FOG_L = hexToLinear(0x10284a);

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
  azimuth: 112, elevation: 54, color: CYAN_L, intensity: 0.72,
  length: 92, actor: 20, caster: 44, unit: [W, H],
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
}, KEY_PATCH)));

const STYLE = {
  shadow: makeStyle({ z: Z.SURFACE - 0.012, occ: 0, shade: 'flat', mat: MAT.ink }),
  body: makeStyle({ z: Z.ACTOR, occ: 0, shade: 'round', mat: MAT.matte, outline: 0x02050c }),
  enemy: makeStyle({ z: Z.ACTOR, occ: 0, shade: 'round', mat: MAT.matte, outline: 0x2a0714 }),
  boss: makeStyle({ z: Z.ACTOR, occ: 0, shade: 'round', mat: MAT.matte, outline: 0xffb03d }),
  bolt: makeStyle({ z: Z.HERO, occ: 0, emis: 150, emisGI: 62, shade: 'round', mat: MAT.rune }),
  goldBolt: makeStyle({ z: Z.HERO, occ: 0, emis: 135, emisGI: 52, shade: 'round', mat: MAT.rune }),
  roseBolt: makeStyle({ z: Z.HERO, occ: 0, emis: 115, emisGI: 42, shade: 'round', mat: MAT.rune, outline: 0x2a0714 }),
  gem: makeStyle({ z: Z.HERO, occ: 0, emis: 105, emisGI: 42, shade: 'round', mat: MAT.rune }),
  prop: makeStyle({ z: Z.PROP, occ: 0, shade: 'round', mat: MAT.stone }),
};

const hex = (v, fallback = 0xffffff) => {
  if (typeof v === 'number') return v & 0xffffff;
  if (typeof v === 'string' && v[0] === '#') return parseInt(v.slice(1), 16) & 0xffffff;
  return fallback;
};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const len2 = (x, y) => Math.sqrt(x * x + y * y) || 1;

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
      b.ellipse(fp.x, fp.y, 2.1 * k + 0.4, 1.15 * k + 0.3, fp.a, fp.seed ? 0x0a1a33 : 0x0c1f3c);
      void ca; void sa;
    }
    for (const e of sim.state.enemies) {
      if (e.dead) continue;
      b.ellipse(e.x, e.y + e.r * 0.62, e.r * 0.9, e.r * 0.34, 0, 0x02050c);
    }
    const p = sim.state.player;
    b.ellipse(p.x, p.y + 10, 12, 4, 0, 0x02050c);
  }

  function drawPickups(b, fx) {
    for (const g of sim.state.gems) {
      const bob = Math.sin(g.t * 4) * 1.5;
      b.style(STYLE.gem);
      b.tri(g.x, g.y - 5 + bob, g.x - 4, g.y + bob, g.x + 4, g.y + bob, g.tier >= 3 ? CYAN[4] : CYAN[3]);
      b.tri(g.x, g.y + 5 + bob, g.x - 4, g.y + bob, g.x + 4, g.y + bob, g.tier >= 2 ? CYAN[3] : CYAN[2]);
      if ((g.t * 5) % 1 < 0.35) fx.star(g.x + 3, g.y - 5 + bob, 4, CYAN[4], 0.8, 1);
    }
    for (const c of sim.state.coins) {
      const bob = Math.sin(c.t * 4.4) * 1.2;
      b.style(STYLE.goldBolt);
      b.circle(c.x, c.y + bob, 3.5, GOLD[3]);
      b.pixel(c.x - 1, c.y - 1 + bob, GOLD[4]);
    }
  }

  function eyePair(b, e, color = ROSE[4]) {
    const p = sim.state.player;
    let ux = p.x - e.x, uy = p.y - e.y;
    const d = Math.hypot(ux, uy) || 1;
    ux /= d; uy /= d;
    const nx = -uy, ny = ux, fwd = e.r * 0.24, sep = e.r * 0.27;
    const rr = Math.max(1.3, e.r * 0.12);
    for (const side of [-1, 1]) {
      const x = e.x + ux * fwd + nx * sep * side, y = e.y + uy * fwd + ny * sep * side;
      b.circle(x, y, rr, color);
      b.pixel(x - ux * 0.4, y - uy * 0.4, 0xfff3f5);
    }
  }

  function drawEnemy(b, e) {
    const col = hex(e.color, ROSE[3]);
    const flash = e.flash > 0;
    const body = flash ? 0xffe7ef : col;
    b.style(e.boss ? STYLE.boss : STYLE.enemy);
    if (e.boss) {
      const r = e.r;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + e.t * 0.2;
        b.tri(e.x + Math.cos(a) * r * 0.55, e.y + Math.sin(a) * r * 0.55,
          e.x + Math.cos(a - 0.18) * r * 0.92, e.y + Math.sin(a - 0.18) * r * 0.92,
          e.x + Math.cos(a + 0.18) * r * 0.92, e.y + Math.sin(a + 0.18) * r * 0.92,
          ROSE[1]);
      }
      b.circle(e.x, e.y, r * 0.78, body);
      b.circle(e.x, e.y, r * 0.48, ROSE[2]);
      b.circle(e.x, e.y - r * 0.1, r * 0.18, GOLD[3]);
      eyePair(b, e, GOLD[4]);
      return;
    }
    if (e.kind === 'runner') {
      const a = Math.atan2(e.vy, e.vx) || 0;
      b.tri(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r,
        e.x + Math.cos(a + 2.45) * e.r * 0.9, e.y + Math.sin(a + 2.45) * e.r * 0.9,
        e.x + Math.cos(a - 2.45) * e.r * 0.9, e.y + Math.sin(a - 2.45) * e.r * 0.9,
        body);
      b.circle(e.x - Math.cos(a) * 2, e.y - Math.sin(a) * 2, e.r * 0.42, ROSE[2]);
      b.circle(e.x + Math.cos(a) * e.r * 0.34, e.y + Math.sin(a) * e.r * 0.34, Math.max(1.4, e.r * 0.13), GOLD[4]);
    } else if (e.kind === 'tank' || e.kind === 'elite') {
      b.circle(e.x, e.y, e.r, body);
      b.circle(e.x - e.r * 0.25, e.y - e.r * 0.2, e.r * 0.44, ROSE[2]);
      b.rect(e.x - e.r * 0.58, e.y - 1, e.r * 1.16, 2, ROSE[1]);
      b.rect(e.x - e.r * 0.46, e.y - e.r * 0.48, e.r * 0.92, Math.max(2, e.r * 0.12), STONE[3]);
      eyePair(b, e, e.kind === 'elite' ? ROSE[4] : GOLD[4]);
      if (e.kind === 'elite') {
        for (let i = 0; i < 5; i++) {
          const a = i * Math.PI * 2 / 5 + e.t;
          b.line(e.x + Math.cos(a) * e.r * 0.5, e.y + Math.sin(a) * e.r * 0.5,
            e.x + Math.cos(a) * e.r * 1.15, e.y + Math.sin(a) * e.r * 1.15, 2, ROSE[4]);
        }
      }
    } else if (e.kind === 'spitter') {
      b.circle(e.x, e.y, e.r, body);
      b.circle(e.x, e.y - 2, e.r * 0.55, VIOLET[2]);
      b.circle(e.x, e.y - 2, e.r * 0.22, ROSE[4]);
      eyePair(b, e, CYAN[4]);
    } else {
      // chaser: a lumpy rose void-spawn, not a plain token.
      b.circle(e.x, e.y, e.r * 0.86, body);
      b.circle(e.x - e.r * 0.42, e.y + e.r * 0.1, e.r * 0.46, flash ? body : ROSE[2]);
      b.circle(e.x + e.r * 0.38, e.y + e.r * 0.12, e.r * 0.42, flash ? body : ROSE[2]);
      b.circle(e.x, e.y - e.r * 0.22, e.r * 0.24, ROSE[4]);
      eyePair(b, e, ROSE[4]);
    }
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
          const tx = -Math.sin(a), ty = Math.cos(a);
          b.tri(x + tx * 7, y + ty * 7, x - tx * 7, y - ty * 7, x + Math.cos(a) * 4, y + Math.sin(a) * 4, hex(def.color, 0xc7a6ff));
          fx.glow(x, y, 10, hex(def.color, 0xc7a6ff), 0.12, 1.5);
        }
      }
    }
  }

  function drawProjectiles(b, fx) {
    for (const bl of sim.state.pbullets) {
      const sp = len2(bl.vx, bl.vy), ux = bl.vx / sp, uy = bl.vy / sp;
      if (bl.kind === 'boom') {
        b.style(STYLE.goldBolt);
        b.circle(bl.x, bl.y, 5, GOLD[3]);
        b.line(bl.x - 5, bl.y, bl.x + 5, bl.y, 2, GOLD[4]);
        b.line(bl.x, bl.y - 5, bl.x, bl.y + 5, 2, GOLD[4]);
      } else if (bl.kind === 'fire') {
        b.style(STYLE.roseBolt);
        b.circle(bl.x, bl.y, 6, 0xff9b5c);
        fx.glow(bl.x, bl.y, 16, 0xff9b5c, 0.22, 2);
      } else if (bl.kind === 'missile') {
        b.style(STYLE.roseBolt);
        b.tri(bl.x + ux * 8, bl.y + uy * 8, bl.x - uy * 4 - ux * 4, bl.y + ux * 4 - uy * 4, bl.x + uy * 4 - ux * 4, bl.y - ux * 4 - uy * 4, ROSE[3]);
        fx.line(bl.x - ux * 8, bl.y - uy * 8, bl.x - ux * 15, bl.y - uy * 15, 2, ROSE[4], 0.35);
      } else {
        b.style(STYLE.bolt);
        b.line(bl.x - ux * 5, bl.y - uy * 5, bl.x + ux * 8, bl.y + uy * 8, 3, CYAN[4]);
        b.pixel(bl.x + ux * 8, bl.y + uy * 8, 0xeaf6ff);
      }
    }
    for (const eb of sim.state.ebullets) {
      b.style(STYLE.roseBolt);
      b.circle(eb.x, eb.y, eb.r + 1, ROSE[3]);
      b.circle(eb.x, eb.y, Math.max(2, eb.r - 2), ROSE[4]);
    }
    for (const m of sim.state.minions) {
      b.style(STYLE.gem);
      b.circle(m.x, m.y, 5, 0xa8ff9e);
      b.pixel(m.x - 1, m.y - 1, 0xe6ffdf);
    }
  }

  function drawPlayer(b, fx) {
    const p = sim.state.player;
    const moving = Math.abs(p.vx) + Math.abs(p.vy) > 4;
    const bob = moving ? Math.sin(sim.state.time * 13) * 1.2 : Math.sin(sim.state.time * 3) * 0.5;
    const fx0 = p.faceX || 0, fy0 = p.faceY || -1;
    const lx = p.x + fx0 * 2 - fy0 * 7;
    const ly = p.y + fy0 * 2 + fx0 * 7 + 5;
    b.style(STYLE.body);
    const spd = Math.hypot(p.vx, p.vy);
    if (spd > 12) {
      const bx = -p.vx / spd, by = -p.vy / spd;
      b.tri(p.x + bx * 5 - by * 5, p.y + by * 5 + bx * 5 + bob,
        p.x + bx * 5 + by * 5, p.y + by * 5 - bx * 5 + bob,
        p.x + bx * 14, p.y + by * 14 + bob, VIOLET[1]);
    }
    // cloak and hood: a small readable lantern-bearer at 1×.
    b.tri(p.x - 8, p.y + 10 + bob, p.x + 8, p.y + 10 + bob, p.x, p.y - 6 + bob, VIOLET[2]);
    b.ellipse(p.x, p.y + 3 + bob, 6.5, 8, 0, VIOLET[3]);
    b.circle(p.x, p.y - 7 + bob, 5.8, STONE[2]);
    b.circle(p.x + fx0 * 1.8, p.y - 6.4 + bob + fy0 * 1.4, 3.1, INK[0]);
    b.pixel(p.x + fx0 * 3 - 1, p.y - 7 + bob + fy0 * 2, CYAN[3]);
    b.pixel(p.x - 2, p.y - 10 + bob, STONE[4]);
    b.pixel(p.x - 2, p.y + 2 + bob, GOLD[2]);
    // the lantern is separate bright gold: the readability anchor and the moving light source.
    b.style(STYLE.goldBolt);
    b.line(p.x + fx0 * 3, p.y - 1 + bob, lx, ly, 1, GOLD[2]);
    b.circle(lx, ly, 2.8, GOLD[3]);
    b.pixel(lx - 1, ly - 1, GOLD[4]);
    fx.glow(lx, ly, 13, GOLD[3], 0.2, 2);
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
      for (const e of sim.state.enemies) if (!e.dead) drawEnemy(b, e);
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
      // XP ribbon, then the compact run cluster. Exact UI colours are deliberately not scene-light dependent.
      ui.rect(0, 0, W, 5, UI.panel2, 0.92);
      ui.rect(0, 0, Math.round(W * hud.xpFrac), 5, UI.cyan, 0.95);
      ui.rect(10, 12, 128, 15, UI.panel, 0.88);
      ui.rect(12, 14, 124, 11, UI.faint, 0.95);
      ui.rect(12, 14, Math.round(124 * clamp(hud.hp / hud.maxHp, 0, 1)), 11, hud.hp / hud.maxHp < 0.28 ? UI.danger : UI.gold, 1);
      font.draw(ui, `${Math.ceil(hud.hp)}/${hud.maxHp}`, 74, 16, { font: font.FONT_TINY, color: UI.black, align: 'center' });
      font.draw(ui, `WAVE ${hud.wave}${hud.endless ? '+' : ''}/${hud.waveTotal}`, 148, 13, { font: font.FONT_UI, color: UI.ink, shadow: UI.black });
      font.draw(ui, hud.timeText, W - 14, 13, { font: font.FONT_UI, color: UI.cyanHi, align: 'right', shadow: UI.black });
      font.draw(ui, `LV ${hud.level}  K ${hud.kills}  G ${hud.gold}`, 12, 34, { font: font.FONT_TINY, color: UI.dim, shadow: UI.black });
      font.draw(ui, `${hud.score}`, W - 14, 33, { font: font.FONT_UI, color: UI.gold, align: 'right', shadow: UI.black });
      for (let i = 0; i < hud.inventory.length && i < 8; i++) {
        const it = hud.inventory[i], x = 12 + i * 24;
        ui.rect(x, 48, 20, 18, UI.panel, 0.78);
        ui.rect(x, 48, 20, 2, it.type === 'weapon' ? UI.cyan : UI.gold, 0.95);
        font.draw(ui, it.key.slice(0, 3).toUpperCase(), x + 10, 53, { font: font.FONT_TINY, color: UI.ink, align: 'center' });
        font.draw(ui, `${it.level}`, x + 17, 59, { font: font.FONT_TINY, color: UI.gold, align: 'right' });
      }
      if (hud.boss) {
        ui.rect(66, H - 34, W - 132, 15, UI.panel, 0.9);
        ui.rect(68, H - 32, W - 136, 11, UI.faint, 1);
        ui.rect(68, H - 32, Math.round((W - 136) * hud.boss.frac), 11, UI.rose, 1);
        font.draw(ui, hud.boss.kind.toUpperCase(), W / 2, H - 49, { font: font.FONT_TINY, color: UI.rose, align: 'center', shadow: UI.black });
      }
      if (hud.bossWarning > 0 && sim.state.mode === 'play') {
        font.draw(ui, 'SOMETHING CROSSES THE TREE LINE', W / 2, 112, { font: font.FONT_UI, color: UI.rose, align: 'center', shadow: UI.black });
      }
      // Damage floaters are world-space text projected through the camera, but drawn in the stable UI layer.
      const camX = cam.x, camY = cam.y;
      for (const f of sim.state.floaters) {
        const a = clamp(f.life / f.max, 0, 1);
        font.draw(ui, f.text, f.x - camX, f.y - camY - 14, {
          font: f.crit ? font.FONT_BOLD : font.FONT_TINY,
          color: hex(f.color, f.crit ? UI.gold : UI.ink), align: 'center', shadow: UI.black,
        });
        void a;
      }
      if (sim.state.time < 4 && sim.state.mode === 'play') {
        font.draw(ui, 'DRAG OR WASD — SURVIVE THE WAVES', W / 2, H - 86, { font: font.FONT_TINY, color: UI.dim, align: 'center', shadow: UI.black });
      }
      if (sim.state.mode === 'play' && bannerText) {
        const ba = sim.state.time - bannerT;
        if (ba < 1.9) {
          font.draw(ui, bannerText, W / 2, 188, { font: font.FONT_BOLD, color: ba < 1.1 ? UI.cyanHi : UI.dim, align: 'center', shadow: UI.black });
        }
      }
      if (sim.state.mode === 'upgrade') {
        ui.rect(0, 0, W, H, UI.black, 0.48);
        font.draw(ui, 'THE RING OFFERS', W / 2, 238, { font: font.FONT_BOLD, color: UI.cyanHi, align: 'center', shadow: UI.black });
        font.draw(ui, 'choose one', W / 2, 258, { font: font.FONT_TINY, color: UI.dim, align: 'center' });
        for (let i = 0; i < sim.state.offers.length; i++) {
          const r = cardGeom(i), c = sim.state.offers[i], sel = i === upgradeSel;
          ui.rect(r.x, r.y, r.w, r.h, sel ? UI.panel2 : UI.panel, 0.96);
          ui.rect(r.x, r.y, 3, r.h, sel ? UI.gold : UI.cyan, 1);
          ui.rect(r.x + 12, r.y + 14, 28, 28, c.type === 'weapon' ? UI.cyan : c.type === 'curse' ? UI.rose : UI.gold, 0.9);
          const info = infoOf(c.key);
          font.draw(ui, info[0].slice(0, 2), r.x + 26, r.y + 23, { font: font.FONT_TINY, color: UI.black, align: 'center' });
          font.draw(ui, info[0], r.x + 50, r.y + 13, { font: font.FONT_UI, color: sel ? UI.gold : UI.ink });
          font.draw(ui, `${c.type === 'evolve' ? 'EVOLVE · ' + c.base.toUpperCase() : c.type.toUpperCase()}${c.isNew ? ' · NEW' : ' · LV ' + (c.level + 1)}`, r.x + 50, r.y + 31, { font: font.FONT_TINY, color: c.type === 'curse' ? UI.rose : c.type === 'evolve' ? UI.gold : UI.dim });
          font.draw(ui, info[1], r.x + 50, r.y + 47, { font: font.FONT_TINY, color: c.type === 'curse' ? UI.rose : UI.ink });
          font.draw(ui, sel ? 'CONFIRM / TAP' : ' ', r.x + r.w - 10, r.y + r.h - 18, { font: font.FONT_TINY, color: UI.gold, align: 'right' });
        }
      }
      if (paused) {
        ui.rect(0, 0, W, H, UI.black, 0.52);
        font.draw(ui, 'PAUSED', W / 2, H / 2 - 18, { font: font.FONT_BOLD, color: UI.ink, align: 'center', shadow: UI.black });
        font.draw(ui, 'P / ESC TO RESUME', W / 2, H / 2 + 8, { font: font.FONT_TINY, color: UI.dim, align: 'center' });
      }
      if (sim.state.mode === 'dead' || sim.state.mode === 'win') {
        const win = sim.state.mode === 'win';
        ui.rect(0, 0, W, H, UI.black, 0.56);
        font.draw(ui, win ? 'DAWN HOLDS' : 'THE SNOW TAKES YOU', W / 2, 318, { font: font.FONT_BOLD, color: win ? UI.cyanHi : UI.rose, align: 'center', shadow: UI.black });
        font.draw(ui, `time ${hud.timeText}   wave ${hud.wave}`, W / 2, 354, { font: font.FONT_UI, color: UI.ink, align: 'center' });
        font.draw(ui, `kills ${hud.kills}   level ${hud.level}   score ${hud.score}`, W / 2, 374, { font: font.FONT_TINY, color: UI.dim, align: 'center' });
        ui.rect(W / 2 - 82, 430, 164, 48, UI.panel2, 0.96);
        ui.rect(W / 2 - 82, 430, 164, 3, UI.gold, 1);
        font.draw(ui, 'RUN AGAIN', W / 2, 448, { font: font.FONT_UI, color: UI.gold, align: 'center' });
        font.draw(ui, 'tap / confirm', W / 2, 466, { font: font.FONT_TINY, color: UI.dim, align: 'center' });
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
