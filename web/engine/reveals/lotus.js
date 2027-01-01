import { alpha, mix } from './color.js';
import { baseCss, button, caption, flash, flashCss, metalGradient, monoCss, monogramHtml, scene } from './kit.js';

const OPEN_MS = 2000;

/** The front ring closes over the centre; the rings behind taper, so light leaks between them. */
const PETAL = 'M100 0C118 40 184 108 192 196C198 284 130 340 100 400C70 340 2 284 8 196C16 108 82 40 100 0Z';
const OGEE = 'M100 0C103 76 196 118 194 226C192 308 128 346 100 400C72 346 8 308 6 226C4 118 97 76 100 0Z';
const VEINS = [0, 18, 38, 58].map((x) => `M100 ${26 + x * 0.5}C${100 + x * 1.3} 130 ${100 + x * 1.5} 270 100 ${392 - x * 0.4}M100 ${26 + x * 0.5}C${100 - x * 1.3} 130 ${100 - x * 1.5} 270 100 ${392 - x * 0.4}`).join('');

const PETALS = 8;
/** Front ring first. Petals meet at the centre and hinge on their outer tips; `over` is the half drawn on top. */
const RINGS = [
  { name: 'inner', over: 0, shape: PETAL, size: 0.62, delay: 130, tone: 0 },
  { name: 'middle', over: 1, shape: OGEE, size: 0.9, delay: 290, tone: 0.34 },
  { name: 'outer', over: 0, shape: OGEE, size: 1.32, delay: 430, tone: 0.7 },
];

function petalSymbol(s, { name, tone, shape }) {
  const { m } = s;
  const shade = mix(m.rich, m.night, 0.4);
  const tip = mix(mix(m.petal, '#FFE3DA', 0.2), shade, tone * 0.62);
  const body = mix(mix(m.petal, '#FFF4EC', 0.74), shade, tone * 0.66);
  const foot = mix(mix(m.petal, '#FFEFD2', 0.5), shade, tone * 0.7);
  return `<linearGradient id="${s.ref(name)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${foot}"/><stop offset=".3" stop-color="${body}"/><stop offset=".66" stop-color="${mix(body, tip, 0.45)}"/><stop offset="1" stop-color="${tip}"/></linearGradient>
<symbol id="${s.ref(`${name}-petal`)}" viewBox="0 0 200 400" preserveAspectRatio="none"><path d="${shape}" fill="url(#${s.ref(name)})"/><path d="${shape}" fill="${s.url('curl')}"/><path d="${VEINS}" fill="none" stroke="${mix(tip, shade, 0.2)}" stroke-opacity=".3" stroke-width="1.1"/><path d="${shape}" fill="none" stroke="${s.url('metal')}" stroke-width="2.6" stroke-opacity="${1 - tone * 0.35}"/></symbol>`;
}

/** Every second petal lies over its neighbours, which keeps the flower symmetric. */
const half = (odd) => Array.from({ length: PETALS / 2 }, (_, i) => i * 2 + odd);
const weave = (over) => [...half(1 - over), ...half(over)];

const ring = (s, { name }, petals) =>
  `<div class="${s.p}-ring ${s.p}-${name}">${petals.map((i) => `<div class="${s.p}-spoke ${s.p}-a${i}"><div class="${s.p}-petal"><svg width="100%" height="100%" aria-hidden="true"><use href="#${s.ref(`${name}-petal`)}"/></svg></div></div>`).join('')}</div>`;

function css(s) {
  const { p, m } = s;
  const angles = Array.from({ length: PETALS }, (_, i) => `.${p}-a${i}{transform:rotate(${i * 45}deg)}`).join('');
  const rings = RINGS.map(({ name, size, delay, over }) => {
    const stagger = Array.from({ length: PETALS }, (_, i) => `.is-open .${p}-bloom .${p}-${name} .${p}-a${i} .${p}-petal{animation-delay:${delay + (i % 2 === over ? 0 : 120)}ms}`).join('');
    return `.${p}-${name}{--l:calc(${size}*var(--d))}${stagger}`;
  }).join('\n');
  return `${baseCss(s, { openMs: OPEN_MS })}${flashCss(s, { delay: 160, duration: 1900, size: 640 })}
.${p}-stage{--d:max(calc(54*var(--h)),calc(54*var(--w)))}
.${p}-water{position:absolute;inset:0;background:radial-gradient(60% 46% at 50% 50%,${mix(m.rich, '#FFD592', 0.2)},${m.rich} 46%,${m.night});will-change:opacity}
.${p}-bloom{position:absolute;inset:0;will-change:transform}
.${p}-ring,.${p}-spoke{position:absolute;left:50%;top:50%;width:0;height:0}
.${p}-spoke{left:0;top:0}
${angles}
.${p}-petal{position:absolute;left:calc(-.45*var(--l));bottom:calc(-1*var(--l) - 1px);width:calc(.9*var(--l));height:calc(1.02*var(--l));transform-origin:50% 100%}
.${p}-bloom .${p}-petal{will-change:transform,opacity}
.${p}-petal svg{filter:drop-shadow(0 -2px 7px ${alpha(m.night, 0.5)})}
${rings}
.${p}-seal{--k:min(1px,calc(100*var(--w)/340),calc(100*var(--h)/600));position:absolute;left:0;right:0;top:50%;height:0;display:flex;flex-direction:column;align-items:center;gap:calc(34*var(--k));pointer-events:none}
.${p}-seal .ov-reveal-btn{flex:none;width:calc(132*var(--k));height:calc(132*var(--k));margin-top:calc(-66*var(--k));border-radius:50%;pointer-events:auto;color:${m.onMetal}}
.${p}-seal .${p}-tap{flex:none}
.${p}-heart{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:100%;transition:transform .5s var(--sp)}
.ov-reveal-btn:active .${p}-heart{transform:scale(1.05)}
.${p}-heart svg{position:absolute;inset:0;filter:drop-shadow(0 8px 14px ${alpha(m.night, 0.55)})}
.${p}-heart .${p}-mono{position:relative}
.${p}-halo{position:absolute;inset:-46%;border-radius:50%;background:radial-gradient(circle,${alpha('#FFE7AE', 0.85)} 34%,${alpha('#FFE0A0', 0)} 70%);animation:${p}-breathe 2.4s ease-in-out infinite alternate}
.is-open .${p}-bloom{animation:${p}-bloom 2200ms linear both}
.is-open .${p}-bloom .${p}-petal{animation:${p}-unfold 1320ms linear both}
.is-open .${p}-water{animation:${p}-leave 700ms ease-in 420ms both}
.is-open .${p}-seal{animation:${p}-heart 620ms linear 40ms both}
.is-open .${p}-tap{animation:${p}-leave 160ms ease-out both}
@keyframes ${p}-bloom{0%{transform:none;animation-timing-function:ease-out}8%{transform:scale(.965);animation-timing-function:cubic-bezier(.45,0,.3,1)}100%{transform:scale(1.34) rotate(8deg)}}
@keyframes ${p}-unfold{0%{transform:perspective(calc(4*var(--d))) rotateX(0deg);animation-timing-function:cubic-bezier(.4,0,.6,1)}12%{transform:perspective(calc(4*var(--d))) rotateX(4deg);animation-timing-function:cubic-bezier(.5,0,.4,1)}74%{opacity:1}100%{transform:perspective(calc(4*var(--d))) rotateX(-92deg);opacity:0;visibility:hidden}}
@keyframes ${p}-heart{0%{transform:none;opacity:1;animation-timing-function:ease-out}22%{transform:scale(.9);opacity:1;animation-timing-function:cubic-bezier(.22,1,.36,1)}100%{transform:scale(1.5);opacity:0;visibility:hidden}}${monoCss(s, 0.76)}`;
}

/** The seed pod at the centre of the flower, with a fringe of stamens. */
function heart(s) {
  const { p, m } = s;
  const stamens = Array.from({ length: 40 }, (_, i) => {
    const a = (i * Math.PI) / 20;
    const r = i % 2 ? 62 : 56;
    const at = (d) => `${(66 + d * Math.cos(a)).toFixed(1)} ${(66 + d * Math.sin(a)).toFixed(1)}`;
    return [`M${at(44)}L${at(r)}`, `M${at(r)}h0`];
  });
  return `<span class="${p}-heart"><svg viewBox="0 0 132 132" aria-hidden="true"><g fill="none" stroke="${s.url('metal')}" stroke-linecap="round"><path d="${stamens.map((d) => d[0]).join('')}" stroke-width="1.6"/><path d="${stamens.map((d) => d[1]).join('')}" stroke="${m.metalShine}" stroke-width="5"/></g><circle cx="66" cy="66" r="49" fill="${s.url('pod')}" stroke="${s.url('metal')}" stroke-width="2"/><circle cx="66" cy="66" r="43.5" fill="none" stroke="${m.metalDark}" stroke-opacity=".4" stroke-width="1.2" stroke-dasharray=".1 5.3" stroke-linecap="round"/></svg><span aria-hidden="true" class="${p}-mono">${monogramHtml(s)}</span></span>`;
}

export const lotus = {
  id: 'lotus',
  render(ctx) {
    const s = scene('lotus', ctx);
    const { p, m } = s;
    const [inner, middle, backdrop] = RINGS;
    const defs = `<svg width="0" height="0" aria-hidden="true"><defs>${metalGradient(s)}<radialGradient id="${s.ref('pod')}" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="${m.metalShine}"/><stop offset=".6" stop-color="${mix(m.metal, '#FFF1C6', 0.34)}"/><stop offset="1" stop-color="${mix(m.metal, '#FFF1C6', 0.05)}"/></radialGradient><linearGradient id="${s.ref('curl')}"><stop offset="0" stop-color="${m.night}" stop-opacity=".34"/><stop offset=".22" stop-color="#fff" stop-opacity=".12"/><stop offset=".5" stop-color="${m.night}" stop-opacity=".08"/><stop offset=".78" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="${m.night}" stop-opacity=".22"/></linearGradient>${RINGS.map((r) => petalSymbol(s, r)).join('')}</defs></svg>`;
    const html = `<div class="${p}">${defs}<div class="${p}-fit ${p}-stage ${p}-end"><div class="${p}-water">${ring(s, backdrop, half(1 - backdrop.over))}</div><div class="${p}-bloom">${ring(s, backdrop, half(backdrop.over))}${ring(s, middle, weave(middle.over))}${ring(s, inner, weave(inner.over))}</div>${flash(s)}<div class="${p}-seal">${button(s, `<span class="${p}-halo"></span>${heart(s)}`)}${caption(s)}</div></div></div>`;
    return { html, css: css(s), openMs: OPEN_MS };
  },
};
