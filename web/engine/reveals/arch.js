import { alpha, mix } from './color.js';
import { baseCss, bleedCss, metalGradient, scene, seal, sealCss } from './kit.js';
import { mandala, rosette } from './ornament.js';

const OPEN_MS = 2000;

/** The pointed arch of the design at scale `k`; `floor` closes it below the screen. */
function archPath(k, floor) {
  const w = 100 * k;
  const shoulder = 422 - 40 * k;
  const tip = 422 - 260 * k;
  const f = (v) => Number(v.toFixed(1));
  return `M${f(195 - w)} ${floor}V${f(shoulder)}C${f(195 - w)} ${f(shoulder - w * 0.8)} ${f(195 - w * 0.35)} ${f(tip + w * 0.25)} 195 ${f(tip)}C${f(195 + w * 0.35)} ${f(tip + w * 0.25)} ${f(195 + w)} ${f(shoulder - w * 0.8)} ${f(195 + w)} ${f(shoulder)}V${floor}`;
}

/** Cusps: a string of beads following the inside of an arch. */
const beads = (s, k) =>
  `<path d="${archPath(k, 1700)}" stroke="${s.m.metalShine}" stroke-width="3.4" stroke-linecap="round" stroke-dasharray="0 9.6"/>`;

const WALLS = [
  { name: 'far', hole: 0.72, rings: [[0.72, 2.6, 1], [0.84, 1.5, 0.55]], bead: 0.78, tone: 0.1 },
  { name: 'mid', hole: 1.05, rings: [[1.05, 2.6, 1], [1.18, 1.4, 0.45]], bead: 1.115, tone: 0.34 },
  { name: 'near', hole: 1.42, rings: [[1.42, 2.8, 1], [1.56, 1.4, 0.5], [2.2, 1.6, 0.5], [2.34, 1, 0.28], [3.1, 1.4, 0.34], [4, 1.2, 0.24]], bead: 1.49, tone: 0.56 },
];

function wall(s, { name, hole, rings, bead, tone }) {
  const { p, m } = s;
  const metal = s.url('metal');
  const fill = s.ref(name);
  const lines = rings.map(([k, w, o]) => `<path d="${archPath(k, 1700)}" stroke="${metal}" stroke-width="${w}" stroke-opacity="${o}"/>`).join('');
  const crown = name === 'near'
    ? `<circle cx="195" cy="58" r="33" fill="${mix(m.rich, m.night, 0.5)}" stroke="${metal}" stroke-width="2.4"/>${mandala(195, 58, 24, 12, metal)}${[-380, -180, 570, 770].map((x) => mandala(x, 300, 40, 12, metal, { opacity: 0.4 })).join('')}<path d="${rosette(52, 120, 34, 8)}${rosette(338, 120, 34, 8)}" stroke="${metal}" stroke-opacity=".75" fill="${metal}" fill-opacity=".14"/>`
    : '';
  return `<div class="${p}-wall ${p}-${name}"><svg width="100%" height="100%" viewBox="0 0 390 844" aria-hidden="true" fill="none"><defs><radialGradient id="${fill}" gradientUnits="userSpaceOnUse" cx="195" cy="470" r="${Math.round(330 * hole + 130)}"><stop offset="0" stop-color="${mix(m.rich, '#FFD592', 0.5 - tone * 0.5)}"/><stop offset=".55" stop-color="${mix(m.rich, m.night, tone * 0.7)}"/><stop offset="1" stop-color="${mix(m.rich, m.night, tone + 0.34)}"/></radialGradient></defs><path fill-rule="evenodd" fill="url(#${fill})" d="M-3000 -1600H3400V2500H-3000Z${archPath(hole, 1700)}Z"/>${name === 'near' ? `<path fill-rule="evenodd" fill="${s.url('lattice')}" d="M-3000 -1600H3400V2500H-3000Z${archPath(1.56, 1700)}Z"/>` : ''}${lines}${beads(s, bead)}${crown}</svg></div>`;
}

function css(s) {
  const { p, m } = s;
  const fly = (name, delay, duration) =>
    `.is-open .${p}-${name}{animation:${p}-fly ${duration}ms linear ${delay}ms both}`;
  return `${baseCss(s, { openMs: OPEN_MS, height: 844 })}${sealCss(s)}
.${p}-stage{--far:5}
@container (min-aspect-ratio:3/4){.${p}-stage{--far:12}}
${bleedCss(`.${p}-wall`)}
.${p}-wall{transform-origin:50% 51%}
.${p}-wall svg{filter:drop-shadow(0 0 16px ${alpha(m.night, 0.75)})}
.${p}-veil{position:absolute;inset:0;background:radial-gradient(62% 46% at 50% 54%,#FFF9E8,#FFE7B4 42%,${mix('#F2B765', m.accent, 0.25)} 78%,${mix('#D98A3C', m.rich, 0.3)});will-change:opacity}
.${p}-rays{position:absolute;left:50%;top:51%;width:calc(820*var(--u));height:calc(820*var(--u));margin:calc(-410*var(--u)) 0 0 calc(-410*var(--u));border-radius:50%;background:radial-gradient(circle,rgba(255,246,218,.95),rgba(255,224,160,.45) 30%,rgba(255,210,130,0) 66%);opacity:0}
.is-open .${p}-veil{animation:${p}-veil 900ms ease-out 180ms both}
.is-open .${p}-rays{animation:${p}-rays 1500ms ease-out both}
${fly('near', 60, 1240)}
${fly('mid', 210, 1390)}
${fly('far', 380, 1520)}
@keyframes ${p}-veil{0%{opacity:1}30%{opacity:.9}100%{opacity:0;visibility:hidden}}
@keyframes ${p}-rays{0%{opacity:0;transform:scale(.4)}34%{opacity:.95}100%{opacity:0;transform:scale(2)}}
@keyframes ${p}-fly{0%{transform:none;opacity:1;animation-timing-function:ease-out}10%{transform:scale(.975);animation-timing-function:cubic-bezier(.66,0,.58,1)}78%{opacity:1}100%{transform:scale(var(--far));opacity:0;visibility:hidden}}`;
}

export const arch = {
  id: 'arch',
  render(ctx) {
    const s = scene('arch', ctx);
    const { p, m } = s;
    const defs = `<svg width="0" height="0" aria-hidden="true"><defs>${metalGradient(s)}<pattern id="${s.ref('lattice')}" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M13 0L26 13L13 26L0 13ZM13 6L20 13L13 20L6 13Z" fill="none" stroke="${m.metalLight}" stroke-opacity=".13"/></pattern></defs></svg>`;
    const html = `<div class="${p}">${defs}<div class="${p}-fit ${p}-stage ${p}-end"><div class="${p}-veil"></div>${WALLS.map((w) => wall(s, w)).join('')}<div class="${p}-rays"></div>${seal(s)}</div></div>`;
    return { html, css: css(s), openMs: OPEN_MS };
  },
};
