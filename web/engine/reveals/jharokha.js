import { alpha, mix } from './color.js';
import { baseCss, bleedCss, metalGradient, scene, seal, sealCss } from './kit.js';
import { cuspedArch, mandala, rosette } from './ornament.js';

const OPEN_MS = 2150;
/** The window opening, in the 390 x 844 scene. */
const WIN = { x: 195, half: 88, spring: 362, rise: 112, sill: 604 };
const HOLE = `${cuspedArch(WIN.x, WIN.half, WIN.spring, WIN.rise)}V${WIN.sill}H${WIN.x - WIN.half}Z`;
const WALL = 'M-1000 -200H1390V1050H-1000Z';

/** Light on the stone, leaning towards the template's own metal. */
const sunlight = (m) => mix('#FFC98A', m.metalLight, 0.55);

const range = (n) => Array.from({ length: n }, (_, i) => i);

function definitions(s) {
  const { m } = s;
  const stop = (o, c, a = 1) => `<stop offset="${o}" stop-color="${c}"${a < 1 ? ` stop-opacity="${a}"` : ''}/>`;
  const lit = mix(m.rich, sunlight(m), 0.42);
  return `<svg width="0" height="0" aria-hidden="true"><defs>${metalGradient(s)}
<radialGradient id="${s.ref('wall')}" gradientUnits="userSpaceOnUse" cx="195" cy="450" r="520">${stop(0, mix(m.rich, sunlight(m), 0.3))}${stop(0.36, m.rich)}${stop(1, mix(m.rich, m.night, 0.82))}</radialGradient>
<linearGradient id="${s.ref('stone')}" x1="0" y1="0" x2="0" y2="1">${stop(0, lit)}${stop(0.5, mix(m.rich, sunlight(m), 0.2))}${stop(1, mix(m.rich, m.night, 0.3))}</linearGradient>
<linearGradient id="${s.ref('column')}">${stop(0, mix(m.rich, m.night, 0.5))}${stop(0.32, lit)}${stop(0.62, m.rich)}${stop(1, mix(m.rich, m.night, 0.7))}</linearGradient>
<linearGradient id="${s.ref('under')}" x1="0" y1="0" x2="0" y2="1">${stop(0, m.night, 0.75)}${stop(1, m.night, 0)}</linearGradient>
<radialGradient id="${s.ref('lamp')}" gradientUnits="userSpaceOnUse" cx="195" cy="450" r="210">${stop(0, '#FFEDBE')}${stop(0.5, mix('#F6A94A', m.accent, 0.2))}${stop(1, mix('#B8561C', m.rich, 0.35))}</radialGradient>
<pattern id="${s.ref('jali')}" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="translate(195 8)"><path d="M0 0H22V22H0ZM11 2.4L13.6 8.4L19.6 11L13.6 13.6L11 19.6L8.4 13.6L2.4 11L8.4 8.4Z" fill-rule="evenodd" fill="${mix(m.rich, m.night, 0.46)}"/><path d="M11 2.4L13.6 8.4L19.6 11L13.6 13.6L11 19.6L8.4 13.6L2.4 11L8.4 8.4Z" fill="none" stroke="${m.metalLight}" stroke-opacity=".5" stroke-width=".7"/><circle r="2.1" fill="${m.metalLight}" fill-opacity=".75"/><circle cx="22" r="2.1" fill="${m.metalLight}" fill-opacity=".75"/><circle cy="22" r="2.1" fill="${m.metalLight}" fill-opacity=".75"/><circle cx="22" cy="22" r="2.1" fill="${m.metalLight}" fill-opacity=".75"/></pattern>
<pattern id="${s.ref('ashlar')}" width="96" height="64" patternUnits="userSpaceOnUse"><path d="M0 .5H96M0 32.5H96M24 0V32M72 32V64" stroke="${m.night}" stroke-opacity=".28"/><path d="M0 1.6H96M0 33.6H96M25 1V32M73 33V64" stroke="#fff" stroke-opacity=".05"/></pattern>
<clipPath id="${s.ref('left')}"><path d="M0 0H195V844H0Z"/></clipPath>
</defs></svg>`;
}

const svg = (s, name, body) => `<svg class="${s.p}-${name}" width="100%" height="100%" viewBox="0 0 390 844" aria-hidden="true" fill="none">${body}</svg>`;

function shutter(s, side) {
  const { p } = s;
  const metal = s.url('metal');
  return `<div class="${p}-shutter ${p}-${side}"><div class="${p}-half">${svg(s, 'pane', `<g clip-path="${s.url('left')}"><path d="${HOLE}" fill="${s.url('lamp')}"/><path d="${HOLE}" fill="${s.url('jali')}"/><path d="M107 604V478H195V604Z" fill="${mix(s.m.rich, s.m.night, 0.4)}"/><path d="M107 478H195M107 492H195M107 592H195" stroke="${metal}" stroke-width="2"/><path d="${rosette(151, 542, 30, 10)}" stroke="${metal}" stroke-width="1.3" fill="${metal}" fill-opacity=".16"/><circle cx="151" cy="542" r="34" stroke="${metal}"/><path d="${HOLE}" stroke="${metal}" stroke-width="7"/><path d="M193 240V604" stroke="${metal}" stroke-width="4"/></g>`)}</div></div>`;
}

/** Small blind niches that carry the wall out to the sides on wide screens. */
const niche = (s, x) => {
  const d = `${cuspedArch(x, 46, 330, 66, 7)}V560H${x - 46}Z`;
  const outer = `${cuspedArch(x, 60, 326, 86, 7)}V574H${x - 60}Z`;
  const metal = s.url('metal');
  return `<path d="${outer}" fill="${s.m.night}" fill-opacity=".2" stroke="${metal}" stroke-opacity=".5" stroke-width="1.4"/><path d="${d}" fill="${s.m.night}" fill-opacity=".5" stroke="${metal}" stroke-opacity=".8" stroke-width="1.8"/>${mandala(x, 452, 26, 10, metal, { opacity: 0.6 })}`;
};

function facade(s) {
  const metal = s.url('metal');
  const column = (x) => `<g><path d="M${x - 9} 296H${x + 9}L${x + 7.5} 586H${x - 7.5}Z" fill="${s.url('column')}"/><path d="M${x - 14} 284H${x + 14}L${x + 9} 298H${x - 9}ZM${x - 9} 586H${x + 9}L${x + 14} 604H${x - 14}Z" fill="${s.url('column')}" stroke="${metal}" stroke-width="1.2"/><path d="M${x - 9} 306H${x + 9}M${x - 8} 436H${x + 8}M${x - 8} 444H${x + 8}M${x - 8} 576H${x + 8}" stroke="${metal}" stroke-width="1.6"/></g>`;
  const spandrel = [134, 256].map((x) => `<path d="${rosette(x, 270, 15, 8)}" stroke="${metal}" stroke-width="1.1" fill="${metal}" fill-opacity=".2"/><circle cx="${x}" cy="270" r="18" stroke="${metal}" stroke-opacity=".7"/>`).join('');
  return svg(s, 'wall', `<path fill-rule="evenodd" d="${WALL}${HOLE}" fill="${s.url('wall')}"/><path fill-rule="evenodd" d="${WALL}${HOLE}" fill="${s.url('ashlar')}"/>${[-600, -430, -260, -90, 480, 650, 820, 990].map((x) => niche(s, x)).join('')}<path fill-rule="evenodd" d="M70 236H320V604H70Z${HOLE}" fill="${s.url('stone')}"/><path d="M93 246H297" stroke="${metal}" stroke-width="1.6"/>${spandrel}<path d="${HOLE}" stroke="${metal}" stroke-width="3.4"/><path d="${cuspedArch(195, 97, 362, 128)}V604H98" stroke="${metal}" stroke-opacity=".5" stroke-width="1.2"/>${column(84)}${column(306)}`);
}

function balcony(s) {
  const { m } = s;
  const metal = s.url('metal');
  const stone = s.url('stone');
  const scallops = 'a11 11 0 0 1 -22 0'.repeat(15);
  const ribs = range(7).map((i) => i + 1).map((i) => {
    const x = 195 + (i - 4) * 30;
    return `M${x} ${142 + Math.abs(i - 4) ** 2 * 1.6}C${x + (i - 4) * 5} 168 ${x + (i - 4) * 7} 184 ${x + (i - 4) * 8} 200`;
  }).join('');
  const finial = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-9 0H9L6 -7C15 -12 14 -25 0 -28C-14 -25 -15 -12 -6 -7ZM0 -28C6 -33 4 -39 0 -48C-4 -39 -6 -33 0 -28Z" fill="${metal}" stroke="${m.metalDark}" stroke-width=".8"/></g>`;
  const roof = `<path d="M44 206C64 168 116 134 195 128C274 134 326 168 346 206Z" fill="${stone}" stroke="${metal}" stroke-width="2"/><path d="${ribs}" stroke="${metal}" stroke-opacity=".5"/>${finial(195, 130, 1)}${finial(120, 150, 0.66)}${finial(270, 150, 0.66)}`;
  const eave = `<path d="M70 232H320V276H70Z" fill="${s.url('under')}"/><path d="M36 206H354L362 222H28Z" fill="${stone}" stroke="${metal}" stroke-width="1.6"/><path d="M360 222${scallops}H28V222Z" fill="${mix(m.rich, sunlight(m), 0.16)}" stroke="${metal}" stroke-width="1.5"/>`;
  const posts = range(9).map((i) => `<path d="M${75 + i * 30} 622V676" stroke="${metal}" stroke-width="2.4"/>`).join('');
  const tiles = range(8).map((i) => `<path d="${rosette(90 + i * 30, 649, 10.5, 8)}" stroke="${metal}" fill="${metal}" fill-opacity=".25" stroke-width=".9"/>`).join('');
  const rail = `<path d="M56 602H334L340 618H50Z" fill="${stone}" stroke="${metal}" stroke-width="2"/><path d="M62 618H328V680H62Z" fill="${mix(m.rich, m.night, 0.34)}" stroke="${metal}" stroke-width="1.4"/>${posts}${tiles}<path d="M50 680H340L330 696H60Z" fill="${stone}" stroke="${metal}" stroke-width="2"/>`;
  const petals = [[60, 330, 9, 696, 40], [96, 294, 7, 726, 38], [132, 258, 5, 754, 34]].map(([a, b, n, y, h]) => {
    const w = (b - a) / n;
    return range(n).map((i) => {
      const x = a + i * w;
      const lean = (x + w / 2 - 195) * -0.16;
      return `<path d="M${x.toFixed(1)} ${y}C${(x + lean * 0.3).toFixed(1)} ${y + h * 0.7} ${(x + w * 0.3 + lean).toFixed(1)} ${y + h * 0.9} ${(x + w / 2 + lean).toFixed(1)} ${y + h}C${(x + w * 0.7 + lean).toFixed(1)} ${y + h * 0.9} ${(x + w + lean * 0.3).toFixed(1)} ${y + h * 0.7} ${(x + w).toFixed(1)} ${y}Z"/>`;
    }).join('');
  });
  const corbel = `<g fill="${stone}" stroke="${metal}" stroke-width="1.3">${[...petals].reverse().join('')}</g><path d="M180 788H210L195 822Z" fill="${metal}"/>`;
  return svg(s, 'front', `${corbel}${rail}${roof}${eave}`);
}

function css(s) {
  const { p, m } = s;
  return `${baseCss(s, { openMs: OPEN_MS, height: 844 })}${sealCss(s, { size: 120 })}
.${p}-stage{--zoom:5.4}
@container (min-aspect-ratio:3/4){.${p}-stage{--zoom:10}}
${bleedCss(`.${p}-layer`)}
.${p}-layer{transform-origin:50% 54%}
.${p}-wall{position:absolute;inset:0;filter:drop-shadow(0 0 12px ${alpha(m.night, 0.6)})}
.${p}-front{filter:drop-shadow(0 12px 14px ${alpha(m.night, 0.7)})}
.${p}-glow{position:absolute;inset:0;background:radial-gradient(calc(190*var(--u)) calc(300*var(--u)) at 50% 54%,#FFF8E4,#FFDF9E 46%,${alpha('#F2B04F', 0)});will-change:opacity}
.${p}-room{position:absolute;left:50%;top:50%;width:calc(390*var(--u));height:calc(844*var(--u));margin:calc(-422*var(--u)) 0 0 calc(-195*var(--u));perspective:calc(620*var(--u));perspective-origin:50% 52%}
.${p}-shutter{position:absolute;top:0;bottom:0;left:0;width:50%;transform-origin:54.9% 50%;will-change:transform}
.${p}-half{position:absolute;top:0;left:0;height:100%;width:200%}
.${p}-right{left:50%;transform-origin:45.1% 50%}
.${p}-right .${p}-half{left:-100%;transform:scaleX(-1)}
.${p}-spill{position:absolute;inset:0;background:radial-gradient(calc(300*var(--u)) calc(420*var(--u)) at 50% 54%,rgba(255,240,200,.85),rgba(255,214,140,.34) 46%,rgba(255,206,120,0));opacity:0}
.is-open .${p}-left{animation:${p}-left 1250ms linear 120ms both}
.is-open .${p}-right{animation:${p}-right 1250ms linear 150ms both}
.is-open .${p}-glow{animation:${p}-glow 1000ms ease-in 420ms both}
.is-open .${p}-spill{animation:${p}-spill 1900ms ease-out 200ms both}
.is-open .${p}-back{animation:${p}-through 1560ms linear 780ms both}
.is-open .${p}-fore{animation:${p}-through 1400ms linear 740ms both}
@keyframes ${p}-left{0%{transform:none;animation-timing-function:cubic-bezier(.4,0,.6,1)}14%{transform:rotateY(-3deg);animation-timing-function:var(--sp)}100%{transform:rotateY(104deg)}}
@keyframes ${p}-right{0%{transform:none;animation-timing-function:cubic-bezier(.4,0,.6,1)}14%{transform:rotateY(3deg);animation-timing-function:var(--sp)}100%{transform:rotateY(-104deg)}}
@keyframes ${p}-glow{0%{opacity:1}100%{opacity:0;visibility:hidden}}
@keyframes ${p}-spill{0%{opacity:0;transform:scale(.7)}30%{opacity:1}100%{opacity:0;transform:scale(2.2)}}
@keyframes ${p}-through{0%{transform:none;opacity:1;animation-timing-function:ease-in-out}12%{transform:scale(.982);animation-timing-function:cubic-bezier(.62,0,.6,1)}80%{opacity:1}100%{transform:scale(var(--zoom));opacity:0;visibility:hidden}}`;
}

export const jharokha = {
  id: 'jharokha',
  render(ctx) {
    const s = scene('jharokha', ctx);
    const { p } = s;
    const html = `<div class="${p}">${definitions(s)}<div class="${p}-fit ${p}-stage ${p}-end"><div class="${p}-layer ${p}-back"><div><div class="${p}-glow"></div><div class="${p}-room">${shutter(s, 'left')}${shutter(s, 'right')}</div>${facade(s)}</div></div><div class="${p}-layer ${p}-fore">${balcony(s)}</div><div class="${p}-spill"></div>${seal(s)}</div></div>`;
    return { html, css: css(s), openMs: OPEN_MS };
  },
};
