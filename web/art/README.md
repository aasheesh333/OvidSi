# The art studio

All artwork is written by us in code and baked into WebP layers. Nothing is traced, downloaded or taken from anyone.

```
npm install --prefix web/art                                   once, for the WebP encoder
node web/art/bake.mjs <templateId>                             bake a scene into web/assets/art/<templateId>/
node web/art/bake.mjs <templateId> --look /tmp/look.png        also save the hero as a guest sees it, with names and card
node web/art/bake.mjs <templateId> --layer front               only one layer, while you work on it
node web/art/bake.mjs _kit --png /tmp/kit --out /tmp/kit --budget 9999     picture sheets of every helper
```

Other options: `--png <folder>` lossless layers, `--out <folder>` somewhere else, `--budget <KB>` (170).
Start by looking at the `_kit` sheets and the two finished scenes, `scenes/_demo_marble_arch.mjs` and `scenes/_demo_night_garden.mjs`.

## A scene

`web/art/scenes/<templateId>.mjs`:

```js
import { W, paste, sky, skyline, archPath, frame, gold, rose, bouquet } from '../kit/index.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'cinzel', ink: '#5c1a1a', nameBox: { x: 50, y: 46, w: 50 }, card: 'ivory' };

function back({ ctx }) {
  paste(ctx, sky({ stops: ['#f6d3c4', '#fff4df'], horizon: 400 }));
  skyline(ctx, { kind: 'domes', x: 110, w: 170, y: 400, h: 60, color: '#efd6c8', windows: null });
}
function arch({ ctx }) {
  const path = archPath({ kind: 'multifoil', top: 110, bottom: 600, w: 210, foils: 9 });
  frame(path, { name: 'royal', width: 18, material: gold.k22() }).draw(ctx, 0, 0, { shadow: { dx: 4, dy: 6, blur: 6, alpha: 0.4 } });
}
function front({ ctx }) {
  bouquet(ctx, [{ sprite: rose({ size: 30 }), x: 40, y: 40 }]);
}

export const layers = [
  { name: 'back', draw: back },
  { name: 'arch', draw: arch, shadowOn: 'back' },
  { name: 'front', draw: front, shadowOn: 'arch' },
];
```

- The canvas is **390 x 560** units; it is baked at twice that. `ctx` is a normal 2D context already scaled, so always work in units.
- `draw` gets `{ ctx, canvas, ...kit }` and may be async. Importing from the kit works too.
- Layers are drawn in order. `back` fills the whole canvas; the others are transparent where they have nothing.
- `shadowOn` and `lightOn` name the layer (or a list) behind that should receive this layer's soft shadows and glows. Use them on every layer that is
  not the back. Without them, fading edges go into the alpha channel, which doubles the file and can show steps. Only name layers that come earlier.
- `look` is only for `--look`. It takes the same values as the template spec and tells you the contrast behind the names.
- Same seed, same picture. Never use `Math.random()`.

## Layers and size

- Two to four layers. Typical: `back` (sky, far planes), `middle` (the arch, wall or frame), `front` (flowers, lanterns, cloth).
- All layers of a template together: at most **170 KB**. The baker picks the best quality that fits. Below quality 64, simplify instead.
- What costs bytes: fine lattice, long flutes, grain, hundreds of tiny leaves. What is almost free: gradients, blur, haze, marble, smooth cloth.
- The page moves layers by depth (up to a few units), so let things run 8 to 10 units past the edge and hide seams behind the nearer layer.

## Composition

1. **A calm space for the names.** A clear area about 200 x 150 units, usually centred between y 150 and 300. No leaves, stars or strong edges in it.
2. **Contrast at least 4.5:1** between the ink and everything behind the names. `--look` measures the worst spot and warns.
3. **The main motif frames the names**: an arch, branches, curtains, a wreath. It must not compete with them.
4. **Nothing important in the lowest 25%** (below y 420). The details card covers it. Keep that area quiet but finished, since the poster shows it.
5. **At least three planes**: far (pale, low contrast, close to the sky colour), middle (the architecture), near (flowers or lamps, richest contrast).
6. **One light, upper left.** The kit does this for you. Turn flowers and metal by less than about 0.4 rad, or render them again with `roll`, `tilt` and `turn`.
   `mirrored()` turns loose pieces back by itself so that their light stays right.
7. **Three main colours and one metal.** Shadows are deep versions of a colour, never grey or black.
8. **No outlines.** If a shape does not read, give it a shadow, a lighter edge or more air behind it.
9. Vary repeated things: make `variants(5, ...)` and pick at random, so no two neighbours are the same picture.
10. No deities, figures, scripture, logos or characters. No boy or girl hints in baby templates.

Before you finish: open the `--look` picture at full size, then shrink it to a thumbnail. The motif must still be clear in the gallery.

## The kit

Everything is exported by `kit/index.js`. Options are in the comment above each function.

### core.js: numbers, colour, canvas

| Helper | What it does | Example |
| --- | --- | --- |
| `rng(seed)` | seeded random with `.range .int .pick .around .chance` | `const r = rng(4); r.range(2, 5)` |
| `noise` `fbm` | smooth noise, about -1..1 | `fbm(x * 0.01, y * 0.01, { octaves: 4 })` |
| `spline` `curve` | a smooth curve through points, as a function or a list | `curve([[0, 0], [40, 30], [90, 10]])` |
| `mix` `lighten` `darken` `tune` | colour mixing that never turns grey | `mix('#b0122f', '#ffd27a', 0.3)` |
| `ramp` `at` `contrast` `rgba` | colour ramps, contrast ratio, css colours | `contrast('#5c1a1a', '#fff4df')` |
| `sheet` `paste` | a spare transparent canvas, and drawing it back | `paste(ctx, s, { alpha: 0.6, blur: 2, blend: 'screen' })` |
| `pixels` | fill a canvas with a function of x and y | `pixels(W, H, (x, y) => [255, y / 3, 90])` |
| `mirrored` `placed` | draw twice as a mirror image; draw moved, turned, scaled | `mirrored(ctx, (g) => corner(g))` |

### materials.js and light.js

| Helper | What it does | Example |
| --- | --- | --- |
| `gold.k22 .k18 .k14 .rose .leaf` | gold by karat, rose gold, gilded wood | `gold.k18({ shine: 0.2 })` |
| `brass` `copper` `silver` `pearl` `gem(color)` | other metals and jewels | `gem('#b0122f')` |
| `marbleStone` `sandstone(color)` `wood(color)` | materials for carved and turned things | `marbleStone({ lift: -0.1 })` a shade darker |
| `silk(color)` `velvet(color)` `rubber(color)` `solid(color)` | cloth, balloons, anything matte or satin | `silk('#a3123a')` |
| `petalSkin(base, tip)` `leafSkin(color)` | living things that let light through | `petalSkin('#c9546c', '#fbdfe0')` |
| `glowing(stops)` | lit from inside | `glowing(['#b85412', '#fff7dc'])` |
| `material(stops, options)` | make your own: a ramp from shadow to light and how it answers light | see the comment in `light.js` |
| `paper` `marble` `stone` `woodgrain` `brushed` `cloth` | full textured grounds to `paste` | `paste(ctx, cloth({ color: '#0f4a38' }))` |
| `damask(ground, motif)` | a repeated motif one tone away | `damask(paper(), (g, c) => palmette(g, { size: c / 2 }))` |

### relief.js: carving

Draw flat shapes; they become raised, moulded, engraved and lit. A shape is an SVG path string or a function that fills and strokes.

```js
const r = relief({ x: 0, y: 0, w: 390, h: 200 });
r.raise(rectPath(20, 20, 350, 160), { height: 2, bevel: 1 })                             // a slab, material 0
 .raise((g) => vines(g, field, { box, groove: 0.5 }), { height: 2.4, bevel: 1.8, material: 1, inside: true })
 .engrave((g) => border(g, { x: 20, y: 30, w: 350, h: 8 }), { depth: 0.6 })
 .cut(windowPath);
r.render([marbleStone(), gold.k22()]).draw(ctx, 0, 0, { shadow: { dx: 3, dy: 5, blur: 5, alpha: 0.4 } });
```

`mould(path, strips)` runs a moulding around an opening, `inlay` changes material only, `ripple` and `age` add worn height and veins, `keep` crops.

### arches.js, jali.js, pillars.js

| Helper | What it does | Example |
| --- | --- | --- |
| `archPath` | opening: `round pointed ogee horseshoe trefoil multifoil` | `archPath({ kind: 'ogee', top: 100, w: 200 })` |
| `frame` `moulding` | a lit moulding around any outline: `slim royal stone deco` | `frame(path, { name: 'royal', width: 16, material })` |
| `rectPath` `along` | a rectangle path; call back at even steps along a path | `along(path, 8, (x, y) => bead.draw(ctx, x, y))` |
| `jali` | pierced screen: `honeycomb hexagon star8 star10 star12` | `jali({ x, y, w: 80, h: 200, kind: 'star10', cell: 50, material })` |
| `lattice` | the same star lines, traced with your own stroke | `lattice(ctx, { kind: 'star8', cell: 30, w: 200, h: 90 })` |
| `pillar` | `mughal fluted temple slim`, standing on its foot | `pillar({ style: 'mughal', h: 280, r: 11, material }).draw(ctx, 80, 480)` |
| `dome` `finial` `petalRing` | ribbed dome, kalash or flame finial, carved petals for a lathe | `dome({ r: 40, onion: 1, ribs: 16, material })` |

### ornament.js: for painting or for `raise`

| Helper | What it does | Example |
| --- | --- | --- |
| `vines` | fills any region with flowing scrolls; leaf tips may pass its edge by a unit or two | `vines(ctx, path, { box, start: [20, 90], radius: [5, 20] })` |
| `acanthus` `floret` `palmette` `paisley` | single leaves, flowers, crests, boteh | `paisley(ctx, { x: 90, y: 60, size: 40, flip: -1 })` |
| `mandala` `mandalaRings` | mandalas and rangoli from rings; flat below 1 lays it on the floor | `mandala(ctx, { x: 195, y: 500, r: 90, flat: 0.3, rings: mandalaRings(3, { colors }) })` |
| `border` | bands: `beads petals dentil rope wave diamonds scallops` | `border(ctx, { x: 0, y: 20, w: 390, h: 9, kind: 'petals' })` |
| `ribbon` | a stroke that swells and thins | `ribbon(ctx, points, (t) => 3 * (1 - t))` |

### flora.js: petal by petal

| Helper | What it does | Example |
| --- | --- | --- |
| `rose` `peony` `lotus` `lotusBud` `marigold` `jasmine` `mogra` `jasmineBud` `fiveflower` | flowers, centred on the origin | `peony({ size: 34, base: '#d98a6a', tip: '#fff0dc', tilt: 0.3, seed: 2 })` |
| `blossom` `petal` | build a new flower from rings of petals | `blossom([{ count: 8, length: 20, width: 9, open: 70 }], { material }).render()` |
| `leaf` | `mango rose olive betel plain`, any material, so gold leaves too | `leaf({ kind: 'mango', size: 40, bend: 0.3 })` |
| `variants` | a set of slightly different pieces | `variants(5, (i) => leaf({ seed: i, bend: i * 0.1 }))` |
| `spray` `bouquet` | a leafy twig; a group with contact shadows | `spray(ctx, leaves, { x: 20, y: 30, rot: 2.3, length: 110 })` |

### hanging.js, drape.js

| Helper | What it does | Example |
| --- | --- | --- |
| `catenary` `plumb` `walk` | a real hanging curve, a straight drop, steps along them | `catenary([20, 0], [180, 10], 60)` |
| `garlandFlowers` `garland` | a set of small blooms, threaded by a pattern (`o y r w g`) | `garland(ctx, points, flowers, { pattern: 'ooyy', rows: 2 })` |
| `toran` `beads` `bell` | mango-leaf door garland, pearl strings, temple bell | `toran(ctx, [80, 60], [310, 60], { flowers, drop: 4 })` |
| `swag` `curtain` | pleated silk with woven border, motifs and fringe | `swag(ctx, { x: -10, w: 200, drop: 110, material: silk('#a3123a'), trim: {}, fringe: {} })` |
| `zariBorder` `booti` `weave` | woven gold: `zari paisley temple plain`, scattered motifs, or your own drawing | `trim: { weave: zariBorder('temple'), size: 0.2 }` |
| `tassel` `rope` `bow` `hangFringe` `loosePetal` | trimmings | `tassel({ h: 50 }).draw(ctx, 90, 120)` |

### lamps.js, party.js

| Helper | What it does | Example |
| --- | --- | --- |
| `flame` `diya` `lightDiya` | a flame, an oil lamp, the lamp with its pool of light | `lightDiya(ctx, diya({ size: 26 }), 60, 430)` |
| `standingLamp` | tiered brass lamp; returns `{ sprite, wicks }` | light each wick with `flame` |
| `lantern` `hangLantern` `paperLantern` | pierced lanterns: `arch star lattice`, and their light | `hangLantern(ctx, lantern({ h: 80 }), 60, 0)` |
| `chandelier` `fairyLights` | crystal chandelier, bulbs on a wire | `chandelier(ctx, { x: 195, w: 180 })` |
| `balloon` `balloonBunch` `bunting` `streamer` `confetti` | party things | `confetti(ctx, { count: 90, avoid: [195, 230, 110, 80] })` |
| `puffStar` `giftBox` `mirrorBall` | more party things | `puffStar({ r: 16, material: gold.k18() })` |

### scenery.js, fx.js

| Helper | What it does | Example |
| --- | --- | --- |
| `sky` `stars` `moon` `cloud` | painted skies and what hangs in them | `moon(ctx, { x: 290, y: 90, r: 34, phase: 0.4 })` |
| `hills` `treeline` `palm` `meadow` | land: soft hills, snow peaks, `round fir cypress` trees | `hills(ctx, { y: 360, height: 90, peaks: true, snow: '#fff' })` |
| `skyline` | `palace temple domes town`; you choose how far away by its colour | `skyline(ctx, { kind: 'palace', y: 370, h: 60, color })` |
| `water` `lightPath` | still water that mirrors what is above it; light on water | `water(ctx, { y: 370 })` after the far planes |
| `glow` `bloom` `godRays` `glint` `sparks` `bokeh` | light | `sparks(ctx, { count: 40, avoid: [195, 230, 120, 80] })` |
| `haze` `vignette` `grade` `fadeOut` | air, darker edges, pulling all colours together | `haze(ctx, { y: 330, h: 60, color: '#fff0dc' })` |
| `nightfall` | turns day pieces into night pieces, except around the lamps | `nightfall(ctx, { lamps: [{ x: 60, y: 120, r: 90 }] })` |
| `dapple` `contactShadow` `goldFlecks` | leaf shadows on a wall, a pool of shadow, gold leaf | `contactShadow(ctx, 90, 470, 60)` |

### mesh.js: anything curved

A surface is `(u, v) => [x, y, z]`. `lathe(profile)` turns a shape, `tube(points, radius)` makes a pipe, `pose({...})` moves it.

```js
const vase = lathe([[0, 0], [12, 0], [18, -20], [8, -38], [11, -44]], { wave: (a) => 0.4 * Math.sin(a * 12) });
model().add(vase, { grid: [90, 90], material: brass(), move: pose({ rx: -0.15 }) }).render().draw(ctx, 195, 400);
```

`paint(u, v, out)` colours a surface: `out.tone` lighter or darker, `out.bump` fine relief, `out.material` another material from `extra`, `out.hole` a gap.
Every `render()` gives a Sprite: `sprite.draw(ctx, x, y, { rot, scale, alpha, shadow, tint, blur })`.

## Fonts

`web/art/fonts/build_fonts.py` rebuilds every font file from the sources; `web/engine/fonts.js` describes them and `web/assets/fonts/LICENSES.md` lists their licences.
