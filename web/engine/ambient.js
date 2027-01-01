/**
 * Ambient effects. `ambientRuntime(type).js` is the body of a function (canvas, palette, reduced)
 * that runs in the guest's browser. It is kept as plain source text, never Function.toString(),
 * because bundlers add helpers to real functions that do not exist on the guest page.
 *
 * Each effect supplies:
 *   count    particles on a phone (wide screens get up to 26)
 *   setup    statements run once; may prepare sprites with sprite(size, draw)
 *   spawn    statements that fill particle `p`; `first` is true for the opening population
 *   step     statements that move and draw `p`; `s` is the frame time in seconds, `t` the clock
 */
const EFFECTS = {
  petals: {
    count: 12,
    setup: `
      var tones = [[mix(pal.wash, '#FFFFFF', .42), mix(pal.wash, '#FFFFFF', .05)], [mix(pal.wash, '#FFF1E6', .66), mix(pal.wash, '#FFFFFF', .28)], [mix(pal.wash, pal.surface, .78), mix(pal.wash, '#FFFFFF', .5)]];
      var art = tones.map(function (tone) { return sprite(44, function (g) {
        var f = g.createLinearGradient(0, -20, 0, 20); f.addColorStop(0, tone[0]); f.addColorStop(1, tone[1]);
        g.fillStyle = f; g.beginPath(); g.moveTo(0, 20); g.bezierCurveTo(-19, 9, -17, -15, -3, -18); g.quadraticCurveTo(0, -14, 3, -18); g.bezierCurveTo(17, -15, 19, 9, 0, 20); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = .8; g.beginPath(); g.moveTo(0, 17); g.quadraticCurveTo(-3, 0, -1, -12); g.moveTo(0, 17); g.quadraticCurveTo(7, 2, 8, -9); g.moveTo(0, 17); g.quadraticCurveTo(-9, 2, -9, -9); g.stroke();
      }); });`,
    spawn: `p.x = rnd(-.05, 1.05) * W; p.y = first ? rnd(-.1, 1) * H : -30; p.z = rnd(.34, .82); p.v = 26 + 34 * p.z; p.a = rnd(0, 6.3); p.w = rnd(.5, 1.1); p.r = rnd(0, 6.3); p.q = rnd(-.7, .7); p.i = Math.floor(rnd(0, 3)); p.o = rnd(.6, .92);`,
    step: `p.a += p.w * s; p.r += p.q * s; p.y += p.v * (.82 + .3 * Math.cos(p.a * 2)) * s; p.x += Math.sin(p.a) * 24 * p.z * s; if (p.y > H + 30) return false; stamp(art[p.i], p.x, p.y, p.z * .78, p.r, .68 + .32 * Math.cos(p.a * 1.7), p.o);`,
  },

  marigold: {
    count: 15,
    setup: `
      var hues = ['#F28A12', '#F7A81C', '#E86A10'].map(function (c) { return mix(c, pal.accent, .1); });
      var art = hues.map(function (c, i) { return sprite(44, function (g) {
        if (i === 2) { var f = g.createLinearGradient(0, -14, 0, 16); f.addColorStop(0, mix(c, '#FFD060', .5)); f.addColorStop(1, c); g.fillStyle = f; g.beginPath(); g.moveTo(0, 16); g.bezierCurveTo(-7, 6, -12, -8, -8, -13); g.quadraticCurveTo(-5, -9, -2, -14); g.quadraticCurveTo(1, -9, 5, -14); g.quadraticCurveTo(7, -9, 10, -11); g.bezierCurveTo(11, -2, 6, 8, 0, 16); g.fill(); return; }
        for (var ring = 0; ring < 4; ring++) { var n = 13 - ring * 2, r = 15 - ring * 3.9; g.fillStyle = mix(c, ring % 2 ? '#FFC94A' : '#A83A06', ring % 2 ? .4 : .14); for (var k = 0; k < n; k++) { var a = k / n * 6.283 + ring * .4; g.beginPath(); g.ellipse(Math.cos(a) * r, Math.sin(a) * r, 4.6 - ring * .5, 3.4 - ring * .3, a, 0, 7); g.fill(); } }
      }); });`,
    spawn: `p.x = rnd(-.02, 1.02) * W; p.y = first ? rnd(-.1, 1) * H : -26; p.i = Math.random() < .6 ? 2 : Math.floor(rnd(0, 2)); p.z = p.i === 2 ? rnd(.5, .9) : rnd(.38, .62); p.v = 30 + 36 * p.z; p.a = rnd(0, 6.3); p.w = rnd(.6, 1.2); p.r = rnd(0, 6.3); p.q = rnd(-.9, .9); p.o = rnd(.7, .96);`,
    step: `p.a += p.w * s; p.r += p.q * s; p.y += p.v * s; p.x += Math.sin(p.a) * 18 * p.z * s; if (p.y > H + 26) return false; stamp(art[p.i], p.x, p.y, p.z * .82, p.r, p.i === 2 ? .66 + .34 * Math.cos(p.a * 1.6) : .86 + .14 * Math.cos(p.a), p.o);`,
  },

  gold_dust: {
    count: 24,
    setup: `
      var gold = mix(pal.accent, '#FFC24A', .3);
      var art = [sprite(34, function (g) { var f = g.createRadialGradient(0, 0, 3, 0, 0, 15); f.addColorStop(0, rgba(mix(gold, '#FFE29A', .6), .5)); f.addColorStop(.4, rgba(mix(gold, '#FFE29A', .6), .14)); f.addColorStop(1, rgba(gold, 0)); g.fillStyle = f; g.fillRect(-17, -17, 34, 34); f = g.createRadialGradient(-1.6, -1.8, .4, 0, 0, 4.6); f.addColorStop(0, '#FFFDF2'); f.addColorStop(.45, mix(gold, '#FFF0BE', .7)); f.addColorStop(1, gold); g.fillStyle = f; g.beginPath(); g.arc(0, 0, 4.4, 0, 7); g.fill(); }), sprite(30, function (g) { g.fillStyle = mix(pal.accent, '#FFE9A8', .42); g.beginPath(); g.moveTo(0, -6); g.lineTo(3.4, 0); g.lineTo(0, 6); g.lineTo(-3.4, 0); g.fill(); g.fillStyle = mix(pal.accent, '#8A5A14', .25); g.beginPath(); g.moveTo(0, -6); g.lineTo(3.4, 0); g.lineTo(0, 1); g.fill(); })];`,
    spawn: `p.x = rnd(0, 1) * W; p.y = first ? rnd(0, 1) * H : H + 12; p.z = rnd(.3, .95); p.v = 8 + 20 * p.z; p.a = rnd(0, 6.3); p.w = rnd(1.2, 2.6); p.i = Math.random() < .55 ? 0 : 1; p.r = rnd(0, 6.3);`,
    step: `p.a += p.w * s; p.y -= p.v * s; p.x += Math.sin(p.a * .4 + p.r) * 9 * s; if (p.y < -12) return false; var k = .5 + .5 * Math.sin(p.a); stamp(art[p.i], p.x, p.y, p.z * (p.i ? .8 : .62), p.r + p.a * .3, p.i ? Math.cos(p.a) : 1, .2 + .7 * k * k);`,
  },

  starlight: {
    count: 24,
    setup: `
      var cool = mix(pal.accent, '#FFFFFF', .62);
      var art = [glowSprite(cool, '#FFFFFF', 26), sprite(60, function (g) {
        var f = g.createRadialGradient(0, 0, 0, 0, 0, 16); f.addColorStop(0, rgba(cool, .5)); f.addColorStop(1, rgba(cool, 0)); g.fillStyle = f; g.fillRect(-16, -16, 32, 32);
        g.fillStyle = '#FFFFFF'; g.beginPath(); for (var k = 0; k < 8; k++) { var r = k % 2 ? 1.8 : k % 4 ? 15 : 25, a = k * .7854; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } g.fill();
      })];
      var meteor = { at: 3.5, x: 0, y: 0, k: 1 };`,
    spawn: `p.x = rnd(.02, .98) * W; p.y = Math.pow(Math.random(), 1.35) * H; p.i = Math.random() < .3 ? 1 : 0; p.z = p.i ? rnd(.26, .5) : rnd(.22, .5); p.a = rnd(0, 6.3); p.w = rnd(.5, 1.5); p.life = rnd(9, 20);`,
    step: `p.a += p.w * s; p.life -= s; if (p.life < 0 && Math.sin(p.a) < -.98) return false; var k = .5 + .5 * Math.sin(p.a); stamp(art[p.i], p.x, p.y, p.z * (.72 + .28 * k), p.i ? .08 : 0, 1, k * k * .92);`,
    after: `
      if (t > meteor.at) { meteor.at = t + rnd(7, 13); meteor.k = 0; meteor.x = rnd(.25, .95) * W; meteor.y = rnd(.03, .24) * H; }
      if (meteor.k < 1) { meteor.k += s / .95; var d = meteor.k * 190, mx = meteor.x - d, my = meteor.y + d * .46, o = Math.sin(Math.min(1, meteor.k) * 3.14), tail = c.createLinearGradient(mx, my, mx + 92, my - 42); tail.addColorStop(0, 'rgba(255,255,255,' + .9 * o + ')'); tail.addColorStop(1, 'rgba(255,255,255,0)'); c.globalAlpha = 1; c.strokeStyle = tail; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(mx, my); c.lineTo(mx + 92, my - 42); c.stroke(); }`,
  },

  fireflies: {
    count: 20,
    setup: `var art = [glowSprite(mix('#FFD65C', pal.accent, .2), '#FFFBE0', 56), glowSprite(mix('#D8F06A', pal.accent, .12), '#FDFFE6', 56)];`,
    spawn: `p.x = rnd(.03, .97) * W; p.y = rnd(.16, .98) * H; p.a = rnd(0, 6.3); p.d = rnd(0, 6.3); p.w = rnd(.7, 1.5); p.z = rnd(.34, .72); p.v = rnd(10, 24); p.i = Math.random() < .7 ? 0 : 1; p.life = rnd(12, 26);`,
    step: `p.a += p.w * s; p.life -= s; p.d += Math.sin(t * .6 + p.w * 9) * 1.5 * s; p.x += Math.cos(p.d) * p.v * s; p.y += Math.sin(p.d) * p.v * .7 * s - 2 * s; if (p.x < -30) p.x = W + 30; if (p.x > W + 30) p.x = -30; if (p.y < -30 || p.y > H + 30) return false; var k = .5 + .5 * Math.sin(p.a); if (p.life < 0 && k < .01) return false; stamp(art[p.i], p.x, p.y, p.z * (.66 + .5 * k), 0, 1, Math.pow(k, 1.5));`,
  },

  snow: {
    count: 26,
    setup: `
      var ice = mix('#FFFFFF', pal.accent, .08), edge = mix(pal.ink, '#6F8FB8', .6);
      var art = [sprite(28, function (g) { var f = g.createRadialGradient(0, 0, 1, 0, 0, 12); f.addColorStop(0, ice); f.addColorStop(.45, rgba(ice, .8)); f.addColorStop(.7, rgba(edge, .07)); f.addColorStop(1, rgba(edge, 0)); g.fillStyle = f; g.fillRect(-14, -14, 28, 28); }), sprite(34, function (g) { g.lineCap = 'round'; [[rgba(edge, .3), 3], [ice, 1.5]].forEach(function (pen) { g.strokeStyle = pen[0]; g.lineWidth = pen[1]; for (var k = 0; k < 6; k++) { g.save(); g.rotate(k * 1.0472); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -14); g.moveTo(-3.6, -11.6); g.lineTo(0, -8.4); g.lineTo(3.6, -11.6); g.moveTo(-2.6, -6.6); g.lineTo(0, -4.4); g.lineTo(2.6, -6.6); g.stroke(); g.restore(); } }); })];`,
    spawn: `p.x = rnd(-.04, 1.04) * W; p.y = first ? rnd(-.05, 1) * H : -16; p.z = Math.pow(Math.random(), 1.6) * .8 + .2; p.i = p.z > .5 && Math.random() < .45 ? 1 : 0; p.v = 14 + 34 * p.z; p.a = rnd(0, 6.3); p.w = rnd(.3, .9); p.r = rnd(0, 6.3); p.q = rnd(-.4, .4);`,
    step: `p.a += p.w * s; p.r += p.q * s; p.y += p.v * s; p.x += (Math.sin(p.a) * 15 + Math.sin(t * .17) * 9) * p.z * s; if (p.y > H + 16) return false; stamp(art[p.i], p.x, p.y, p.i ? p.z * .72 : .2 + p.z * .62, p.r, 1, .4 + .5 * p.z);`,
  },

  confetti: {
    count: 26,
    setup: `
      var inks = [pal.accent, pal.wash, mix(pal.wash, '#FFFFFF', .45), mix(pal.accent, '#FFF3C8', .5), mix(pal.ink, pal.wash, .45)];
      var art = []; inks.forEach(function (ink) { [0, 1, 2].forEach(function (shape) { art.push(sprite(26, function (g) { g.fillStyle = ink; g.strokeStyle = ink; if (shape === 0) { g.fillRect(-4.5, -7.5, 9, 15); g.fillStyle = 'rgba(255,255,255,.26)'; g.fillRect(-4.5, -7.5, 9, 5); } else if (shape === 1) { g.beginPath(); g.arc(0, 0, 5.4, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.arc(-1.6, -1.8, 1.9, 0, 7); g.fill(); } else { g.lineWidth = 2.8; g.lineCap = 'round'; g.beginPath(); g.moveTo(-2, -10); g.bezierCurveTo(7, -6, -7, -1, 2, 3); g.quadraticCurveTo(5, 6, 0, 10); g.stroke(); } })); }); });`,
    spawn: `p.x = rnd(0, 1) * W; p.y = first ? rnd(-.9, .3) * H : rnd(-60, -16); p.i = Math.floor(rnd(0, art.length)); p.z = rnd(.55, 1); p.v = rnd(44, 86); p.a = rnd(0, 6.3); p.w = rnd(1.6, 3.6); p.r = rnd(0, 6.3); p.q = rnd(-1.6, 1.6);`,
    step: `p.a += p.w * s; p.r += p.q * s; p.y += p.v * s; p.x += Math.sin(p.a * .6) * 26 * s; if (p.y > H + 20) return false; var turn = Math.cos(p.a * 1.5); stamp(art[p.i], p.x, p.y, p.z * .95, p.r, .25 + .75 * Math.abs(turn), .72 + .24 * Math.abs(turn));`,
  },

  bubbles: {
    count: 15,
    setup: `
      var hue = [mix(pal.wash, '#FFFFFF', .3), mix(pal.accent, '#FFFFFF', .3), mix('#8FC7E8', '#FFFFFF', .2)];
      var art = hue.map(function (ink) { return sprite(96, function (g) {
        var f = g.createRadialGradient(-6, -8, 6, 0, 0, 44); f.addColorStop(0, rgba('#FFFFFF', .05)); f.addColorStop(.7, rgba(ink, .14)); f.addColorStop(.94, rgba(ink, .5)); f.addColorStop(1, rgba(ink, .12)); g.fillStyle = f; g.beginPath(); g.arc(0, 0, 44, 0, 7); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, 43, 0, 7); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(-20, -22, 11, 5.5, -.78, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(21, 23, 4, 0, 7); g.fill();
      }); });`,
    spawn: `p.x = rnd(.02, .98) * W; p.z = rnd(.12, .46); p.y = first ? rnd(.1, 1.3) * H : H + 50; p.v = 20 + 30 * (1 - p.z); p.a = rnd(0, 6.3); p.w = rnd(.5, 1.1); p.i = Math.floor(rnd(0, 3)); p.end = rnd(-.06, .3) * H;`,
    step: `p.a += p.w * s; p.y -= p.v * s; p.x += Math.sin(p.a) * 14 * s; var near = (p.y - p.end) / 46; if (near < 0) return false; var grow = near < 1 ? 1 + (1 - near) * .16 : 1, squash = 1 + Math.sin(p.a * 2.3) * .03; stamp(art[p.i], p.x, p.y, p.z * grow, 0, squash, Math.min(1, near) * .88);`,
  },
};

const core = (effect) => `
if (reduced || !canvas || !canvas.getContext) return function () {};
var c = canvas.getContext('2d'); if (!c) return function () {};
var pal = {}, base = { ink: '#7A2814', accent: '#C58E3C', surface: '#FFF8EC', wash: '#D25E3A' };
for (var key in base) pal[key] = /^#[0-9a-f]{6}$/i.test((palette || {})[key]) ? palette[key] : base[key];
function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); }
function rgba(h, a) { return 'rgba(' + rgb(h).join(',') + ',' + a + ')'; }
function mix(a, b, k) { var x = rgb(a), y = rgb(b); return '#' + x.map(function (v, i) { return ('0' + Math.round(v + (y[i] - v) * k).toString(16)).slice(-2); }).join(''); }
function rnd(a, b) { return a + Math.random() * (b - a); }
var D = Math.min(2, window.devicePixelRatio || 1), W = 0, H = 0, raf = 0, last = 0, t = 0, list = [];
function sprite(size, draw) { var k = document.createElement('canvas'); k.width = k.height = Math.ceil(size * D); var g = k.getContext('2d'); g.scale(D, D); g.translate(size / 2, size / 2); draw(g); k.size = size; return k; }
function glowSprite(ink, heart, size) { return sprite(size, function (g) { var r = size / 2, f = g.createRadialGradient(0, 0, 0, 0, 0, r); f.addColorStop(0, heart); f.addColorStop(.13, heart); f.addColorStop(.26, rgba(ink, .62)); f.addColorStop(.55, rgba(ink, .16)); f.addColorStop(1, rgba(ink, 0)); g.fillStyle = f; g.fillRect(-r, -r, size, size); }); }
function stamp(art, x, y, scale, turn, flip, opacity) { if (opacity <= .01) return; var cos = Math.cos(turn), sin = Math.sin(turn), h = art.size / 2; c.globalAlpha = Math.min(1, opacity); c.setTransform(cos * scale * flip * D, sin * scale * flip * D, -sin * scale * D, cos * scale * D, x * D, y * D); c.drawImage(art, -h, -h, art.size, art.size); }
${effect.setup}
function spawn(p, first) { ${effect.spawn} return p; }
function move(p, s) { ${effect.step} return true; }
function fit() {
  var w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
  if (w === W && Math.abs(h - H) < 120 && H) return;
  W = w; H = h; canvas.width = Math.round(W * D); canvas.height = Math.round(H * D);
  var want = Math.min(26, Math.round(${effect.count} * Math.max(.8, Math.min(1.7, W / 390))));
  while (list.length < want) list.push(spawn({}, true));
  list.length = want;
}
function frame(now) {
  raf = requestAnimationFrame(frame);
  var s = Math.min(.05, (now - (last || now)) / 1000); last = now; t += s;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, canvas.width, canvas.height);
  for (var i = 0; i < list.length; i++) if (!move(list[i], s)) spawn(list[i], false);
  c.setTransform(D, 0, 0, D, 0, 0);${effect.after || ''}
}
function play() { if (!raf && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }
function pause() { cancelAnimationFrame(raf); raf = 0; }
function visibility() { document.hidden ? pause() : play(); }
fit(); play();
document.addEventListener('visibilitychange', visibility);
window.addEventListener('resize', fit, { passive: true });
return function () { pause(); document.removeEventListener('visibilitychange', visibility); window.removeEventListener('resize', fit); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height); };`;

const CSS = `
.ov-ambient{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;contain:strict}
@media (prefers-reduced-motion:reduce){.ov-ambient{display:none}}
@media print{.ov-ambient{display:none}}`;

/**
 * @param {string} type ambient id; unknown ids and 'none' give empty strings
 * @returns {{ js: string, css: string }} js returns a stop function when called
 */
export function ambientRuntime(type) {
  const effect = Object.hasOwn(EFFECTS, type) ? EFFECTS[type] : null;
  return effect ? { js: core(effect), css: CSS } : { js: '', css: '' };
}
