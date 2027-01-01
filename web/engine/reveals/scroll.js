import { alpha, mix } from './color.js';
import { baseCss, button, caption, flash, flashCss, metalGradient, monoCss, monogramHtml, scene } from './kit.js';
import { mandala, rosette } from './ornament.js';

const OPEN_MS = 2100;

/** One carved roller: paper wound on a rod, with turned finials at both ends. */
function roller(s, name) {
  const { p } = s;
  const finial = `<svg class="${p}-finial" viewBox="0 0 34 60" aria-hidden="true"><path d="M34 12H26C22 12 22 20 18 21C6 23 1 26 1 30C1 34 6 37 18 39C22 40 22 48 26 48H34Z" fill="${s.url('knob')}" stroke="${s.m.metalDark}" stroke-width=".8"/><path d="M26 12V48M18 21V39" stroke="${s.m.metalDark}" stroke-opacity=".7"/><ellipse cx="9" cy="27" rx="5" ry="1.8" fill="#fff" fill-opacity=".7"/></svg>`;
  return `<div class="${p}-roller ${p}-${name}">${finial}<div class="${p}-wound"><i class="${p}-edge"></i></div>${finial}</div>`;
}

function parchment(s) {
  const { p, m } = s;
  const corner = `<svg class="${p}-corner" viewBox="0 0 90 90" aria-hidden="true" fill="none" stroke="${m.paperLine}"><path d="M4 90V4H90" stroke-width="2"/><path d="M11 90V11H90" stroke-opacity=".5"/><path d="${rosette(33, 33, 20, 8)}" fill="${m.paperLine}" fill-opacity=".16"/><circle cx="33" cy="33" r="24" stroke-opacity=".6"/><path d="M57 11C57 26 64 32 78 32M11 57C26 57 32 64 32 78" stroke-opacity=".8"/></svg>`;
  return `<div class="${p}-sheet"><div class="${p}-paper">${corner.repeat(4)}<svg class="${p}-crest" viewBox="0 0 240 240" aria-hidden="true">${mandala(120, 120, 104, 16, m.paperLine, { width: 1.2, opacity: 0.34 })}${mandala(120, 120, 62, 12, m.paperLine, { opacity: 0.4 })}</svg></div></div>`;
}

function tie(s) {
  const { p, m } = s;
  const metal = s.url('metal');
  const strands = Array.from({ length: 9 }, (_, i) => `M${30 + (i - 4) * 2.4} 62C${30 + (i - 4) * 3} 90 ${30 + (i - 4) * 4} 112 ${30 + (i - 4) * 4.2} ${138 - Math.abs(i - 4)}`).join('');
  return `<svg class="${p}-tassel" viewBox="0 0 60 150" aria-hidden="true" fill="none"><path d="M30 0C25 12 35 20 30 34" stroke="${metal}" stroke-width="3.4" stroke-linecap="round"/><circle cx="30" cy="40" r="8.5" fill="${s.url('knob')}" stroke="${m.metalDark}" stroke-width=".7"/><path d="M19 50H41L44 64H16Z" fill="${metal}" stroke="${m.metalDark}" stroke-width=".7"/><path d="M17 64H43C45 90 49 116 50 137C42 143 18 143 10 137C11 116 15 90 17 64Z" fill="${s.url('silk')}"/><path d="${strands}" stroke="${mix(m.rich, '#FFD9B8', 0.5)}" stroke-opacity=".5" stroke-width="1.1"/><path d="M15.6 76H44.4" stroke="${metal}" stroke-width="2.4"/></svg>`;
}

function css(s) {
  const { p, m } = s;
  const u = (n) => `calc(${n}*var(--u))`;
  const wound = [[0, mix(m.paperShade, m.night, 0.5)], [9, m.paperShade], [30, m.paperLight], [52, m.paper], [80, m.paperShade], [100, mix(m.paperShade, m.night, 0.62)]]
    .map(([o, c]) => `${c} ${o}%`).join(',');
  const travel = `calc(50*var(--h) + ${u(70)})`;
  const ease = 'cubic-bezier(.56,0,.28,1)';
  return `${baseCss(s, { openMs: OPEN_MS })}${flashCss(s, { delay: 260, duration: 1500, size: 560 })}
.${p}-stage{--wide:min(calc(84*var(--w)),${u(430)});--lean:1.26}
@container (min-aspect-ratio:3/4){.${p}-stage{--lean:1.1}}
.${p}-scene{position:absolute;inset:0;will-change:transform,opacity}
.${p}-cloth{position:absolute;inset:0;overflow:hidden;background:radial-gradient(70% 50% at 50% 50%,${mix(m.rich, '#FFC98A', 0.24)},${m.rich} 48%,${mix(m.rich, m.night, 0.82)})}
.${p}-cloth svg{position:absolute;inset:0}
.${p}-sheet{position:absolute;inset:0;will-change:clip-path;clip-path:inset(calc(50*var(--h)) calc(50*var(--w) - var(--wide)/2 + ${u(10)}))}
.${p}-paper{position:absolute;inset:0;background:radial-gradient(90% 70% at 50% 50%,${m.paperLight},${m.paper} 56%,${m.paperShade})}
.${p}-corner{position:absolute;left:calc(50*var(--w) - var(--wide)/2 + ${u(24)});top:${u(28)};width:${u(84)};height:${u(84)}}
.${p}-corner:nth-child(2){left:auto;right:calc(50*var(--w) - var(--wide)/2 + ${u(24)});transform:scaleX(-1)}
.${p}-corner:nth-child(3){top:auto;bottom:${u(28)};transform:scaleY(-1)}
.${p}-corner:nth-child(4){left:auto;right:calc(50*var(--w) - var(--wide)/2 + ${u(24)});top:auto;bottom:${u(28)};transform:scale(-1)}
.${p}-crest{position:absolute;left:50%;top:50%;width:${u(240)};height:${u(240)};margin:${u(-120)} 0 0 ${u(-120)}}
.${p}-roller{position:absolute;left:calc(50*var(--w) - var(--wide)/2 - ${u(24)});width:calc(var(--wide) + ${u(48)});top:50%;height:${u(60)};display:flex;align-items:center;will-change:transform;filter:drop-shadow(0 ${u(10)} ${u(10)} ${alpha(m.night, 0.5)})}
.${p}-top{margin-top:${u(-59)}}
.${p}-bottom{margin-top:${u(-1)}}
.${p}-finial{flex:none;width:${u(34)};height:${u(60)}}
.${p}-finial:last-child{transform:scaleX(-1)}
.${p}-wound{position:relative;flex:1;height:100%;margin:0 -1px;border-radius:${u(5)}/50%;background:linear-gradient(180deg,${wound});overflow:hidden}
.${p}-wound::before,.${p}-wound::after{content:"";position:absolute;top:0;bottom:0;width:${u(7)};background:linear-gradient(180deg,${m.metalDark},${m.metalShine} 30%,${m.metal} 52%,${m.metalDark})}
.${p}-wound::before{left:${u(12)}}
.${p}-wound::after{right:${u(12)}}
.${p}-edge{position:absolute;inset:0;transform:translateY(50%);background:linear-gradient(180deg,${alpha(m.onPaper, 0.35)},transparent ${u(2)});opacity:.7;will-change:transform}
.${p}-knot{position:absolute;left:0;right:0;top:50%;height:0;--k:var(--u);display:flex;flex-direction:column;align-items:center;gap:${u(138)};pointer-events:none}
.${p}-knot .ov-reveal-btn{flex:none;width:${u(116)};height:${u(116)};min-width:88px;min-height:88px;margin-top:${u(-58)};border-radius:50%;pointer-events:auto}
.${p}-knot .${p}-tap{flex:none}
.${p}-cord{position:absolute;left:50%;top:50%;width:${u(17)};height:${u(128)};margin:${u(-64)} 0 0 ${u(-8.5)};border-radius:${u(8)};background:repeating-linear-gradient(28deg,${alpha(m.night, 0.5)} 0 ${u(1)},transparent ${u(1)} ${u(5)}),linear-gradient(90deg,${m.metalDark},${m.metalShine} 40%,${m.metal} 62%,${m.metalDark});box-shadow:0 0 ${u(8)} ${alpha(m.night, 0.6)}}
.${p}-tassel{position:absolute;left:50%;top:${u(52)};width:${u(54)};height:${u(135)};margin-left:${u(-27)};transform-origin:50% 0;animation:${p}-swing 2.4s ease-in-out infinite alternate;filter:drop-shadow(0 6px 6px ${alpha(m.night, 0.5)})}
.${p}-medal{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:100%;color:${m.onMetal};transition:transform .5s var(--sp)}
.ov-reveal-btn:active .${p}-medal{transform:scale(1.05)}
.${p}-medal>svg{position:absolute;inset:0;filter:drop-shadow(0 8px 12px ${alpha(m.night, 0.6)})}
.${p}-medal .${p}-mono{position:relative}
.is-open .${p}-knot{animation:${p}-slip 620ms linear both}
.is-open .${p}-knot .${p}-tap{animation:${p}-leave 180ms ease-out both}
.is-open .${p}-top{animation:${p}-up 1440ms linear 280ms both}
.is-open .${p}-bottom{animation:${p}-down 1440ms linear 280ms both}
.is-open .${p}-edge{animation:${p}-roll 260ms linear 380ms 5 both}
.is-open .${p}-sheet{animation:${p}-unroll 1440ms linear 280ms both}
.is-open .${p}-scene{animation:${p}-become 1500ms linear 560ms both}
.is-open .${p}-crest{animation:${p}-leave 420ms ease-in 1000ms both}
@keyframes ${p}-swing{from{transform:rotate(-3deg)}to{transform:rotate(3deg)}}
@keyframes ${p}-slip{0%{transform:none;opacity:1;animation-timing-function:ease-out}24%{transform:scale(.94) translateY(${u(-4)});animation-timing-function:cubic-bezier(.5,0,.8,.5)}62%{opacity:1}100%{transform:translateY(calc(46*var(--h))) rotate(7deg);opacity:0;visibility:hidden}}
@keyframes ${p}-up{0%{transform:none;animation-timing-function:cubic-bezier(.4,0,.6,1)}13%{transform:translateY(${u(3)}) scaleY(1.04);animation-timing-function:${ease}}100%{transform:translateY(calc(-1*${travel})) scaleY(.7)}}
@keyframes ${p}-down{0%{transform:none;animation-timing-function:cubic-bezier(.4,0,.6,1)}13%{transform:translateY(${u(-3)}) scaleY(1.04);animation-timing-function:${ease}}100%{transform:translateY(${travel}) scaleY(.7)}}
@keyframes ${p}-roll{0%{transform:none}100%{transform:translateY(100%)}}
@keyframes ${p}-unroll{0%,13%{clip-path:inset(calc(50*var(--h)) calc(50*var(--w) - var(--wide)/2 + ${u(10)}));animation-timing-function:${ease}}100%{clip-path:inset(calc(-1*${u(92)}) calc(50*var(--w) - var(--wide)/2 + ${u(10)}))}}
@keyframes ${p}-become{0%{transform:none;animation-timing-function:cubic-bezier(.5,0,.4,1)}50%{opacity:1}100%{transform:scale(var(--lean));opacity:0;visibility:hidden}}${monoCss(s, 0.82)}`;
}

/** A struck medal: scalloped edge, beaded ring, monogram. */
function medal(s) {
  const { p, m } = s;
  const lobes = 20;
  const at = (r, i) => `${(58 + r * Math.cos((i * 2 * Math.PI) / lobes)).toFixed(1)} ${(58 + r * Math.sin((i * 2 * Math.PI) / lobes)).toFixed(1)}`;
  const edge = `M${at(52, 0)}${Array.from({ length: lobes }, (_, i) => `A8.6 8.6 0 0 1 ${at(52, i + 1)}`).join('')}Z`;
  return `<span class="${p}-medal"><svg viewBox="0 0 116 116" aria-hidden="true"><path d="${edge}" fill="${s.url('metal')}" stroke="${m.metalDark}" stroke-width=".8"/><circle cx="58" cy="58" r="45" fill="${s.url('face')}" stroke="${m.metalDark}" stroke-opacity=".5"/><circle cx="58" cy="58" r="40.5" fill="none" stroke="${m.metalDark}" stroke-opacity=".55" stroke-width="2" stroke-dasharray=".1 5.3" stroke-linecap="round"/></svg><span aria-hidden="true" class="${p}-mono">${monogramHtml(s)}</span></span>`;
}

function definitions(s) {
  const { m } = s;
  const stops = (list) => list.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
  return `<svg width="0" height="0" aria-hidden="true"><defs>${metalGradient(s)}
<linearGradient id="${s.ref('knob')}" x1="0" y1="0" x2="0" y2="1">${stops([[0, m.metalDark], [0.3, m.metalShine], [0.52, m.metal], [1, m.metalDark]])}</linearGradient>
<linearGradient id="${s.ref('silk')}">${stops([[0, mix(m.rich, m.night, 0.4)], [0.4, mix(m.petal, m.rich, 0.4)], [1, mix(m.rich, m.night, 0.5)]])}</linearGradient>
<linearGradient id="${s.ref('face')}" x1="0" y1="0" x2=".3" y2="1">${stops([[0, m.metalShine], [0.55, mix(m.metal, '#FFF1C6', 0.3)], [1, mix(m.metal, '#FFF1C6', 0.58)]])}</linearGradient>
<pattern id="${s.ref('weave')}" width="78" height="78" patternUnits="userSpaceOnUse" patternTransform="translate(195 0)">${mandala(0, 0, 15, 8, m.metalLight, { width: 0.9 })}${mandala(78, 0, 15, 8, m.metalLight, { width: 0.9 })}${mandala(0, 78, 15, 8, m.metalLight, { width: 0.9 })}${mandala(78, 78, 15, 8, m.metalLight, { width: 0.9 })}${mandala(39, 39, 15, 8, m.metalLight, { width: 0.9 })}<path d="M0 39L19 20M39 0L58 19M78 39L59 58M39 78L20 59M39 0L20 19M0 39L19 58M39 78L58 59M78 39L59 20" stroke="${m.metalLight}" stroke-opacity=".5"/></pattern></defs></svg>`;
}

export const scroll = {
  id: 'scroll',
  render(ctx) {
    const s = scene('scroll', ctx);
    const { p } = s;
    const html = `<div class="${p}">${definitions(s)}<div class="${p}-fit ${p}-stage ${p}-end"><div class="${p}-scene"><div class="${p}-cloth"><svg width="100%" height="100%" viewBox="0 0 390 690" aria-hidden="true"><rect x="-3000" y="-1500" width="6400" height="4000" fill="${s.url('weave')}" opacity=".2"/></svg></div>${parchment(s)}${flash(s)}${roller(s, 'top')}${roller(s, 'bottom')}</div><div class="${p}-knot"><i class="${p}-cord"></i>${tie(s)}${button(s, medal(s))}${caption(s)}</div></div></div>`;
    return { html, css: css(s), openMs: OPEN_MS };
  },
};
