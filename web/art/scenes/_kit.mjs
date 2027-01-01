// Swatches of every helper, for artists to look at:  node web/art/bake.mjs _kit --png /tmp/kit --out /tmp/kit --budget 9999
// Each layer is one sheet. This scene is never published.

import * as kit from '../kit/index.js';

const SHADOW = { dx: 2, dy: 3, blur: 3, alpha: 0.35 };
const { gold, silk, velvet, marbleStone, sandstone, paste, relief, rectPath, variants } = kit;

const label = (ctx, text, x, y, color = '#3a2420') => {
  ctx.save();
  ctx.font = '7px sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
  ctx.restore();
};

function grounds({ ctx }) {
  paste(ctx, kit.paper({ tooth: 0.3 }));
  const list = {
    paper: kit.paper,
    marble: kit.marble,
    stone: (o) => kit.stone({ ...o, rows: 4 }),
    woodgrain: (o) => kit.woodgrain({ ...o, planks: 3 }),
    brushed: kit.brushed,
    velvet: kit.cloth,
    silk: (o) => kit.cloth({ ...o, kind: 'silk', color: '#a8324a' }),
    damask: (o) => kit.damask(kit.paper(o), (g, cell) => kit.palmette(g, { size: cell * 0.6 }), { cell: 40, alpha: 0.35, ...o }),
  };
  Object.entries(list).forEach(([name, make], i) => {
    const x = 8 + (i % 3) * 126;
    const y = 8 + Math.floor(i / 3) * 130;
    paste(ctx, make({ w: 120, h: 112 }), { x, y });
    label(ctx, name, x + 60, y + 120);
  });
  const materials = {
    'gold.k22': gold.k22(),
    'gold.k18': gold.k18(),
    'gold.k14': gold.k14(),
    'gold.rose': gold.rose(),
    'gold.leaf': gold.leaf(),
    brass: kit.brass(),
    copper: kit.copper(),
    silver: kit.silver(),
    marbleStone: marbleStone(),
    sandstone: sandstone(),
    wood: kit.wood(),
    pearl: kit.pearl(),
    gem: kit.gem('#b0122f'),
    silk: silk('#a3123a'),
    velvet: velvet('#0f5a44'),
    rubber: kit.rubber('#4fa3d8'),
  };
  Object.entries(materials).forEach(([name, material], i) => {
    const x = 27 + (i % 8) * 48;
    const y = 428 + Math.floor(i / 8) * 64;
    kit
      .model()
      .add(kit.ball(19), { grid: [60, 40], material })
      .render()
      .draw(ctx, x, y, { shadow: SHADOW });
    label(ctx, name, x, y + 30);
  });
}

function flowers({ ctx }) {
  paste(ctx, kit.paper());
  const row = (y, items) =>
    items.forEach(([name, sprite], i) => {
      const x = (390 * (i + 0.5)) / items.length;
      sprite.draw(ctx, x, y, { shadow: SHADOW });
      label(ctx, name, x, y + 54);
    });
  row(56, [
    ['rose', kit.rose({ size: 42 })],
    ['peony', kit.peony({ size: 46, base: '#d98a6a', tip: '#fff0dc' })],
    ['peony open 1.25', kit.peony({ size: 46, open: 1.25 })],
  ]);
  row(168, [
    ['lotus', kit.lotus({ size: 52 })],
    ['lotus view 0', kit.lotus({ size: 46, view: 0 })],
    ['lotusBud', kit.lotusBud({ size: 46 })],
  ]);
  row(270, [
    ['marigold', kit.marigold({ size: 24 })],
    ['jasmine', kit.jasmine({ size: 24 })],
    ['mogra', kit.mogra({ size: 16 })],
    ['jasmineBud', kit.jasmineBud({ size: 30 })],
    ['fiveflower', kit.fiveflower({ size: 24 })],
  ]);
  ['mango', 'rose', 'olive', 'betel', 'plain'].forEach((kind, i) => {
    kit.leaf({ kind, size: 74 }).draw(ctx, 34 + i * 64, 424, { shadow: SHADOW });
    label(ctx, `leaf ${kind}`, 34 + i * 64, 436);
  });
  kit.leaf({ size: 74, material: gold.k18() }).draw(ctx, 354, 424, { shadow: SHADOW });
  const olive = variants(5, (i) => kit.leaf({ kind: 'olive', size: 34, color: '#7d9a78', bend: (i - 2) * 0.25, seed: i, turn: (i - 2) * 0.3 }));
  const green = variants(5, (i) => kit.leaf({ kind: 'rose', size: 34, bend: (i - 2) * 0.25, seed: i, turn: (i - 2) * 0.3 }));
  kit.spray(ctx, olive, { x: 40, y: 550, rot: 0.5, length: 110 });
  kit.spray(ctx, green, { x: 170, y: 552, rot: 0.3, length: 104, pairs: 4 });
  kit.bouquet(ctx, [
    { sprite: green[1], x: 300, y: 500, rot: -1 },
    { sprite: green[3], x: 320, y: 500, rot: 1.2 },
    { sprite: kit.rose({ size: 24 }), x: 300, y: 505 },
    { sprite: kit.jasmine({ size: 12 }), x: 330, y: 516 },
  ]);
}

function carving({ ctx }) {
  paste(ctx, kit.cloth({ color: '#5a1024' }));
  ['multifoil', 'ogee', 'pointed', 'horseshoe', 'trefoil', 'round'].forEach((kind, i) => {
    const path = kit.archPath({ kind, x: 36 + i * 64, top: 20, bottom: 104, w: 40, rise: 30, foils: 7 });
    kit
      .frame(path, { name: i % 2 ? 'stone' : 'royal', width: 8, material: i % 2 ? marbleStone() : gold.k22(), box: { x: 0, y: 0, w: 390, h: 116 } })
      .draw(ctx, 0, 0, { shadow: SHADOW });
    label(ctx, kind, 36 + i * 64, 124, '#ffe9c8');
  });
  ['honeycomb', 'hexagon', 'star8', 'star10', 'star12'].forEach((kind, i) => {
    kit
      .jali({
        x: 6 + i * 77,
        y: 130,
        w: 72,
        h: 84,
        kind,
        cell: [12, 26, 26, 40, 34][i],
        bar: 1.8,
        material: i % 2 ? marbleStone() : gold.k18(),
        pearls: i === 3 ? 2 : 0,
      })
      .draw(ctx, 0, 0, { shadow: SHADOW });
    label(ctx, kind, 42 + i * 77, 223, '#ffe9c8');
  });
  const field = rectPath(8, 233, 174, 130);
  const carved = relief({ x: 5, y: 230, w: 180, h: 138 }).raise(field, { height: 1, bevel: 0.5 });
  carved.raise((g) => kit.vines(g, field, { box: { x: 8, y: 233, w: 174, h: 130 }, start: [8, 363], radius: [6, 26], groove: 0.5 }), {
    height: 2.6,
    bevel: 1.8,
  });
  carved.render(gold.k22()).draw(ctx, 0, 0);
  const wheel = relief({ x: 200, y: 230, w: 180, h: 140 });
  wheel
    .raise((g) => kit.mandala(g, { x: 290, y: 300, r: 68 }), { height: 2.6, bevel: 2 })
    .render(gold.k18())
    .draw(ctx, 0, 0, { shadow: SHADOW });
  ['beads', 'petals', 'dentil', 'rope', 'wave', 'diamonds', 'scallops'].forEach((kind, i) => {
    const y = 376 + i * 17;
    relief({ x: 5, y, w: 150, h: 14 })
      .raise(rectPath(5, y, 150, 14), { height: 1 })
      .raise((g) => kit.border(g, { x: 5, y: y + 2, w: 150, h: 10, kind }), { height: 2, bevel: 2 })
      .render(gold.k14())
      .draw(ctx);
    label(ctx, kind, 174, y + 9, '#ffe9c8');
  });
  relief({ x: 190, y: 380, w: 195, h: 110 })
    .raise(
      (g) => {
        kit.paisley(g, { x: 232, y: 432, size: 84 });
        kit.palmette(g, { x: 330, y: 470, size: 70, groove: 0.7 });
      },
      { height: 2, bevel: 1.5 },
    )
    .render(gold.k22())
    .draw(ctx, 0, 0, { shadow: SHADOW });
}

function cloths({ ctx }) {
  paste(ctx, kit.stone());
  const red = silk('#a3123a');
  kit.curtain(ctx, { x: -6, y: 0, w: 84, h: 420, folds: 5, tie: { at: 0.62, w: 34 }, material: red, trim: {}, body: { weave: kit.booti(1.2) } });
  for (const [x, seed] of [
    [-10, 1],
    [230, 3],
  ])
    kit.swag(ctx, { x, y: -6, w: 170, drop: 110, material: red, trim: {}, fringe: {}, seed });
  kit.swag(ctx, { x: 100, y: -10, w: 190, drop: 90, material: red, trim: { weave: kit.zariBorder('paisley') }, fringe: {}, seed: 5 });
  const strings = kit.garlandFlowers({ size: 6 });
  kit.garland(ctx, kit.catenary([20, 0], [130, 10], 70), strings, { pattern: 'oooyyy' });
  kit.garland(ctx, kit.plumb(360, 0, 300), strings, { pattern: 'oooooyygyy' });
  kit.garland(ctx, kit.plumb(338, 0, 260), strings, { pattern: 'wwwwwwwog', step: 5, rows: 2 });
  kit.toran(ctx, [110, 150], [310, 150], { flowers: strings, sag: 14, scale: 0.8, drop: 4 });
  kit.beads(ctx, kit.catenary([110, 180], [310, 180], 60), { every: 9 });
  kit.tassel({ h: 60 }).draw(ctx, 160, 210, { shadow: SHADOW });
  kit.bell({ h: 50 }).draw(ctx, 210, 215, { shadow: SHADOW });
  kit.bow({ size: 44, material: silk('#e9b9c0') }).draw(ctx, 270, 250, { shadow: SHADOW });
  kit.finial({ h: 50, material: gold.k22() }).draw(ctx, 312, 290, { shadow: SHADOW });
  ['mughal', 'fluted', 'temple', 'slim'].forEach((style, i) => {
    kit
      .pillar({ style, h: 240, r: 10, material: [gold.k22(), marbleStone(), sandstone(), gold.k14()][i] })
      .draw(ctx, 120 + i * 50, 545, { shadow: SHADOW });
    label(ctx, style, 120 + i * 50, 555);
  });
  kit.dome({ r: 30, material: marbleStone() }).draw(ctx, 350, 440, { shadow: SHADOW });
  kit.dome({ r: 26, ribs: 18, onion: 1, material: gold.leaf() }).draw(ctx, 350, 520, { shadow: SHADOW });
}

function lights({ ctx }) {
  paste(ctx, kit.cloth({ color: '#2a2150' }));
  ['arch', 'star', 'lattice'].forEach((pane, i) =>
    kit.hangLantern(ctx, kit.lantern({ pane, h: 100, sides: [8, 6, 8][i], material: [gold.k18(), kit.brass(), kit.copper()][i] }), 45 + i * 70, 0),
  );
  kit.hangLantern(ctx, kit.paperLantern(), 235, 0, { light: 0.5 });
  kit.chandelier(ctx, { x: 315, w: 140, y: -5 });
  kit.lightDiya(ctx, kit.diya({ size: 44 }), 50, 210);
  kit.lightDiya(ctx, kit.diya({ size: 26, material: kit.brass() }), 110, 210);
  const stand = kit.standingLamp({ h: 150, tiers: 2 });
  stand.sprite.draw(ctx, 170, 300, { shadow: SHADOW });
  for (const [x, y] of stand.wicks) kit.flame(ctx, 170 + x, 300 + y, 9, { halo: 0.6 });
  kit.fairyLights(ctx, kit.catenary([210, 160], [390, 150], 36));
  kit.bunting(ctx, kit.catenary([200, 205], [390, 205], 30));
  ['#f0576a', '#f6c453', '#6fb7c9'].forEach((color, i) => kit.balloon({ h: 70, color }).draw(ctx, 230 + i * 55, 330, { shadow: SHADOW }));
  kit.puffStar().draw(ctx, 40, 320, { shadow: SHADOW });
  kit.puffStar({ r: 24, material: kit.rubber('#8fb8ff') }).draw(ctx, 90, 320, { shadow: SHADOW });
  kit.giftBox().draw(ctx, 50, 430, { shadow: SHADOW });
  kit.mirrorBall({ r: 34 }).draw(ctx, 130, 340);
  kit.streamer().draw(ctx, 190, 340, { shadow: SHADOW });
  kit.confetti(ctx, { box: [210, 350, 170, 90] });
  kit.glint(ctx, 300, 470, 20);
  kit.bokeh(ctx, { box: [0, 490, 390, 70] });
  kit.sparks(ctx, { box: [210, 440, 180, 60] });
}

function views({ ctx }) {
  paste(ctx, kit.sky({ horizon: 200, sun: { x: 120, y: 170, r: 150 } }));
  kit.hills(ctx, { y: 200, height: 110, peaks: true, snow: '#fff4ea', color: '#7d86ab' });
  kit.hills(ctx, { y: 200, height: 40, color: '#6a6f8f', seed: 4 });
  kit.skyline(ctx, { kind: 'palace', x: 60, w: 230, y: 200, h: 80 });
  kit.water(ctx, { y: 200, h: 60 });
  kit.palm(ctx, { x: 340, y: 262, h: 150, lean: -0.15 });
  kit.cloud(ctx, { x: 90, y: 50 });
  ctx.fillStyle = '#1b2350';
  ctx.fillRect(0, 260, 390, 150);
  kit.stars(ctx, { box: [0, 262, 390, 90] });
  kit.moon(ctx, { x: 50, y: 300, r: 20 });
  kit.moon(ctx, { x: 110, y: 300, r: 14, phase: 0.35 });
  kit.skyline(ctx, { kind: 'town', x: 0, w: 125, y: 400, h: 60, color: '#3a4580' });
  kit.skyline(ctx, { kind: 'domes', x: 130, w: 130, y: 400, h: 80, color: '#56609a' });
  kit.skyline(ctx, { kind: 'temple', x: 255, w: 130, y: 400, h: 90, color: '#6a5a90' });
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(0, 400, 390, 160);
  kit.treeline(ctx, { y: 440, height: 30, x0: 0, x1: 130 });
  kit.treeline(ctx, { y: 440, height: 30, kind: 'fir', x0: 130, x1: 260 });
  kit.treeline(ctx, { y: 440, height: 22, kind: 'cypress', x0: 262, x1: 390 });
  kit.meadow(ctx, { y: 500, flowers: ['#e0607a', '#f3c04a'] });
}

export const layers = [
  { name: 'grounds', draw: grounds },
  { name: 'flowers', draw: flowers },
  { name: 'carving', draw: carving },
  { name: 'cloths', draw: cloths },
  { name: 'lights', draw: lights },
  { name: 'views', draw: views },
];
