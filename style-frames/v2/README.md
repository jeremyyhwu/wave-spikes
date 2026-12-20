# Wave Survivor 2.0 · style frames v2

Three visual directions for the SAME moment of the game. Mechanics, numbers,
hitboxes, timing, camera and composition are untouched; only the visual
vocabulary that expresses them changes - the whole *meaning* of the marks, not a
palette swap.

| file | direction |
|---|---|
| `A-bright-cute.png` | A · 明亮可爱 (bright & cute) |
| `B-shinkai.png` | B · 新海诚 (Makoto Shinkai) |
| `C-miyazaki.png` | C · 宫崎骏 (Miyazaki) |

All three: **420×880** (VIEW_W × VIEW_H), pixelcore engine, hardware WebGL2,
nearest-neighbour, one art pixel = one internal pixel, palette-snapped.

## The fixed moment

- Page seed `20261220`, `?demo=1&god=1` (bot-driven demo, invincible)
- `--t 150` → `time(150)` restarts the run and steps exactly 9000 fixed 1/60 s ticks
- `--hud`: the HUD is on in v2 (v1 was pure scene) because the UI language is part
  of the swap. Same HUD content in all three.

Same seed, same ticks, same player/camera/enemies for every direction - only the
drawing changes.

## Where the vocabulary lives

`src/art/vocab.js` is the semantic art module: one branch per direction for
enemies (`drawEnemy`), shots (`drawShot`, `drawEnemyShot`, `drawMinion`,
`drawOrbitShard`) and pickups (`drawGem`, `drawCoin`), plus the lantern
(`drawLantern`). `main.js` calls it from `drawPickups`, `drawEnemy`,
`drawProjectiles`, `drawWeaponFields`, `drawPlayer`, and restyles the HUD in
`drawUi` (`UI_SKIN`, `pill`, `tracked`, `inkRule`). `src/scene/stages.js` carries
the background motifs (`paintSkyVoid`, `paintArenaFloor`). Colour world, light and
shape language still come from `src/art/directions.js` (`RAMPS`, `MOOD`, `ENV`,
`STAGE`, `GLOSS`).

### A · 明亮可爱 (bright & cute)

The world is candy; everything is soft and edible.

| thing | swap |
|---|---|
| projectile | **gummy candy**: a striped gummy worm (knife), a lollipop with a stick (missile), a gumdrop (fire), a donut drop (boom), a jelly bean (enemy shot), a candy star (orbit shard) |
| enemy | **squishy critters**: marshmallow blob (chaser), bouncing bunny bean (runner), chunky cupcake bear (tank/elite), gumball with a straw (spitter), strawberry mochi with a tiny crown (boss) - all with big glossy eyes and blush |
| pickup | **hearts & stars**: XP gem = candy heart, coin = star candy with sparkle |
| ui | **bubble candy**: pill panels built from rounded rows, heart HP, thick playful `FONT_BOLD` labels, round inventory bubbles, pink boss pillow |
| background | candy sky with a **candy moon that has a face**, and **gumdrops + lollipops** scattered on the frosting floor |

### B · 新海诚 (Shinkai)

Dusk drama: light is the subject, figures are only shapes against it.

| thing | swap |
|---|---|
| projectile | **petals & light streaks**: a petal with a long halation trail (knife), a warm lens glow (fire), a light shard (orbit), a dark orb with a warm rim (enemy shot) |
| enemy | **faceless silhouettes in flare haze**: unlit dark masses with a warm rim light and a halo, no eyes at all; boss = spiked silhouette with a ring halo |
| pickup | **fireflies**: green-cyan firefly with wings and a flickering halo (gem), golden firefly (coin) |
| ui | **thin elegant type**: no boxes - hairline rules, 2 px XP line, letter-spaced capitals (`tracked`), a 1 px boss line |
| background | a **utility pole with sagging wires** over layered clouds and flare ghosts in the sky; **fallen petals and thin reflections** on the wet snow |

### C · 宫崎骏 (Miyazaki)

Golden-hour nature: the arena is a forest clearing full of small gods.

| thing | swap |
|---|---|
| projectile | **leaves, seeds & soot**: a spinning leaf (knife), a dandelion seed (missile), a soot ember (fire), a seed pod (enemy shot), a leaf (orbit) |
| enemy | **forest spirits**: kodama with pale face and dark eye holes (chaser), soot sprite (runner), moss boar (tank/elite), mushroom spirit (spitter), antlered forest god (boss) |
| pickup | **acorns**: acorn (gem), golden acorn (coin) |
| ui | **warm paper & ink**: parchment panels, sepia ink, wobbly broken ink rules, torn paper inventory tags |
| background | **birds and drifting leaves** in the sky; **tiny mushrooms and moss cushions** in the grass (plus the grass tufts) |

## Reproduce

```sh
cd /Users/jem/Documents/0.ai+/longtail/factory/wave-survivor-2.0/style-frames/v2
S=/Users/jem/Documents/Resources/skills/pixelcore/skills/pixelcore
node $S/scripts/serve.mjs --port 8141 --detach
export PX_PORT=8141
node $S/scripts/shot.mjs index.html --out A-bright-cute.png --t 150 --params "demo=1&god=1&dir=a" --hud --strict
node $S/scripts/shot.mjs index.html --out B-shinkai.png      --t 150 --params "demo=1&god=1&dir=b" --hud --strict
node $S/scripts/shot.mjs index.html --out C-miyazaki.png     --t 150 --params "demo=1&god=1&dir=c" --hud --strict
```

Deterministic: the same seed and tick count give the same bytes. Each frame was
verified with `--strict`: **0 console errors, 0 exceptions, 0 failed requests,
0 GL errors**, 420×880, non-blank.
