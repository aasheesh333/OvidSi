import { alpha, materials, mix } from './color.js';
import { GLIDE, SETTLE, SPRING } from './motion.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);

const ARIA = { en: 'Tap to open the invitation', hi: 'निमंत्रण खोलने के लिए छुएँ' };
const TAP = { en: 'Tap to open', hi: 'खोलने के लिए छुएँ' };

const graphemes = (s) => [...new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(s)].length;

/** Everything a module needs, with its class prefix and gradient ids already namespaced. */
export function scene(id, ctx) {
  const lang = ctx.lang === 'hi' ? 'hi' : 'en';
  const names = (ctx.names || []).map((s) => String(s || '').trim()).filter(Boolean);
  const mono = String(ctx.mono || names.map((s) => s[0]).join(' & ')).trim();
  const p = `ov-r-${id}`;
  const uid = String(ctx.uid ?? '0').replace(/[^\w-]/g, '');
  return {
    p,
    m: materials(ctx.palette),
    names,
    mono,
    tap: escapeHtml(ctx.tapLabel || TAP[lang]),
    aria: escapeHtml(ctx.openLabel || ARIA[lang]),
    ref: (name) => `${p}-${name}-${uid}`,
    url: (name) => `url(#${p}-${name}-${uid})`,
  };
}

/**
 * Cuts a box down to its padding, which leaves a thin ring. Browsers before December 2023 know only the prefixed
 * form with `xor`; written as one declaration they would drop it, and the ring would cover the whole box.
 */
export const RING_MASK = '-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)';

/** Gradient stops of polished metal, catching light twice. */
export const metalStops = (m) =>
  [[0, m.metalDark], [0.3, m.metalLight], [0.5, m.metal], [0.72, m.metalShine], [1, m.metalDark]]
    .map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');

export const metalGradient = (s, name = 'metal') =>
  `<linearGradient id="${s.ref(name)}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="150" y2="210" spreadMethod="reflect">${metalStops(s.m)}</linearGradient>`;

export const metalCss = (m, angle = '160deg') =>
  `linear-gradient(${angle},${m.metalDark},${m.metalLight} 24%,${m.metal} 46%,${m.metalShine} 64%,${m.metal} 82%,${m.metalDark})`;

/** Monogram markup: initials with a lighter ampersand between them. */
function monogram(s) {
  const [a, b] = s.mono.split(/\s*[&+]\s*/, 2);
  if (!b) return { html: `<span>${escapeHtml(a)}</span>`, size: graphemes(a) > 2 ? 30 : graphemes(a) > 1 ? 44 : 62 };
  return { html: `<span>${escapeHtml(a)}</span><i>&amp;</i><span>${escapeHtml(b)}</span>`, size: graphemes(a + b) > 2 ? 28 : 36 };
}

/** The trigger. Its hit area is the whole screen, so a tap anywhere opens the page. */
export const button = (s, inner) =>
  `<button class="ov-reveal-btn" aria-label="${s.aria}" type="button">${inner}</button>`;

/** Art may run past the screen edge by this much, so small pull-backs never show a gap. */
const BLEED = 28;
export const bleedCss = (layer) => `${layer}{position:absolute;inset:-${BLEED}px;overflow:hidden;will-change:transform,opacity}${layer}>*{position:absolute;inset:${BLEED}px;width:calc(100% - ${2 * BLEED}px);height:calc(100% - ${2 * BLEED}px)}`;

export const caption = (s) => `<span class="${s.p}-tap" aria-hidden="true">${s.tap}</span>`;

/**
 * Root sizing and the trigger shared by all entrances.
 * --w and --h are 1% of the entrance, --u is one design pixel of a 390 x `height` phone.
 */
export function baseCss(s, { height = 690, openMs }) {
  const { p, m } = s;
  return `
.${p}{--w:1vw;--h:1vh;--sp:cubic-bezier(.3,1.45,.5,1);--ss:${GLIDE};position:absolute;inset:0;overflow:hidden;container-type:size;color:${m.onNight};-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
@supports (width:1cqw){.${p}{--w:1cqw;--h:1cqh}}
@supports (transition-timing-function:linear(0,1)){.${p}{--sp:${SPRING};--ss:${SETTLE}}}
.${p} *{box-sizing:border-box}
.${p}-fit{--u:min(calc(100*var(--w)/390),calc(100*var(--h)/${height}));position:absolute;inset:0}
.${p} svg{display:block;overflow:visible}
.${p} .ov-reveal-btn{position:relative;display:flex;align-items:center;justify-content:center;border:0;padding:0;margin:0;background:none;font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.${p} .ov-reveal-btn::after{content:"";position:absolute;inset:-75vmax}
.${p} .ov-reveal-btn:focus-visible{outline:3px solid ${m.onNight};outline-offset:5px;box-shadow:0 0 0 13px ${m.night}}
.${p} .ov-reveal-btn:focus-visible .${p}-halo{visibility:hidden}
.${p}-tap{display:flex;align-items:center;min-height:40px;max-width:84vw;padding:6px 18px;border-radius:20px;font-size:15px;font-weight:600;line-height:1.3;text-align:center;color:${m.onNight};background:linear-gradient(160deg,${alpha(mix(m.night, m.rich, 0.6), 0.86)},${alpha(m.night, 0.92)});box-shadow:inset 0 1px 1px rgba(255,255,255,.32),inset 0 0 0 1px ${alpha(m.metalShine, 0.24)},0 14px 28px -12px rgba(10,1,4,.7);pointer-events:none}
.ov-reveal.is-open .${p}{pointer-events:none}
.ov-reveal.is-instant .${p},.ov-reveal.is-done .${p}{display:none}
@keyframes ${p}-leave{0%{opacity:1}100%{opacity:0;visibility:hidden}}
@keyframes ${p}-breathe{from{opacity:.55;transform:scale(.96)}to{opacity:1;transform:scale(1.05)}}
.ov-reveal.is-open .${p}-end{animation:${p}-leave 1ms linear ${openMs - 10}ms both}
@media (prefers-reduced-motion:reduce){.${p} *,.${p} *::before,.${p} *::after{animation:none!important}}`;
}

/** Warm light that blooms from the centre as the entrance opens. */
export const flash = (s) => `<div class="${s.p}-flash"></div>`;
export const flashCss = (s, { delay = 0, duration = 1500, size = 620, top = '50%' } = {}) => `
.${s.p}-flash{position:absolute;left:50%;top:${top};width:calc(${size}*var(--u));height:calc(${size}*var(--u));margin:calc(${-size / 2}*var(--u)) 0 0 calc(${-size / 2}*var(--u));border-radius:50%;background:radial-gradient(circle,rgba(255,247,224,.96),rgba(255,222,150,.52) 32%,rgba(255,206,120,0) 68%);opacity:0}
.is-open .${s.p}-flash{animation:${s.p}-flash ${duration}ms ease-out ${delay}ms both}
@keyframes ${s.p}-flash{0%{opacity:0;transform:scale(.5)}32%{opacity:1}100%{opacity:0;transform:scale(1.9)}}`;

/** The amber glass seal of the approved design, with the monogram pressed into it. */
export function seal(s) {
  const mono = monogram(s);
  return `<div class="${s.p}-seal">${button(s, `<span class="${s.p}-halo"></span><span class="${s.p}-glass"><span aria-hidden="true" class="${s.p}-mono">${mono.html}</span></span>`)}${caption(s)}</div>`;
}

/** Monogram type; `scale` fits it to seals smaller than the 150 px one. */
export const monoCss = (s, scale = 1) => `
.${s.p}-mono{display:flex;align-items:center;justify-content:center;gap:.2em;font-family:var(--heading,"Cinzel","Playfair Display",Georgia,serif);font-weight:600;font-size:calc(${(monogram(s).size * scale).toFixed(1)}*var(--k)/var(--tz,1));line-height:1;letter-spacing:.01em;white-space:nowrap}
.${s.p}-mono i{font-style:normal;font-size:.68em}`;

export const monogramHtml = (s) => monogram(s).html;

export function sealCss(s, { size = 150 } = {}) {
  const { p, m } = s;
  return `
.${p}-seal{--k:min(1px,calc(100*var(--w)/340),calc(100*var(--h)/600));position:absolute;left:0;right:0;top:50%;height:0;display:flex;flex-direction:column;align-items:center;gap:calc(22*var(--k));pointer-events:none}
.${p}-seal .ov-reveal-btn{flex:none;width:calc(${size}*var(--k));height:calc(${size}*var(--k));margin-top:calc(${-size / 2}*var(--k));border-radius:50%;color:${m.onMetal};pointer-events:auto}
.${p}-seal .${p}-tap{flex:none}
.${p}-glass{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:100%;border-radius:50%;background:linear-gradient(170deg,${mix(m.metal, '#FFF6DC', 0.78)},${mix(m.metal, '#FFF1C6', 0.2)} 56%,${mix(m.metal, '#FFF1C6', 0.55)});box-shadow:inset 0 1.5px 1px rgba(255,255,255,.95),inset 0 -12px 18px -8px rgba(255,250,232,.85),inset 0 10px 18px -12px ${alpha(m.metalDark, 0.6)},inset 0 0 0 1px rgba(255,255,255,.42),0 18px 34px -12px rgba(10,2,4,.66);transition:transform .5s var(--sp),filter .3s}
.${p}-glass::before{content:"";position:absolute;left:20%;top:8%;width:36%;height:15%;border-radius:50%;background:rgba(255,255,255,.85);filter:blur(4px);transform:rotate(-24deg)}
.${p}-glass::after{content:"";position:absolute;inset:7%;border-radius:50%;box-shadow:inset 0 0 0 1px ${alpha(m.metalDark, 0.3)}}
.${p}-halo{position:absolute;inset:-34%;border-radius:50%;background:radial-gradient(circle,${alpha(m.metalLight, 0.6)} 40%,${alpha(m.metalLight, 0)} 70%);animation:${p}-breathe 2.2s ease-in-out infinite alternate}
.ov-reveal-btn:active .${p}-glass{transform:scale(1.05);filter:brightness(1.08)}
.is-open .${p}-seal{animation:${p}-seal 480ms linear both}
.is-open .${p}-seal .${p}-tap{animation:${p}-leave 180ms ease-out both}
@keyframes ${p}-seal{0%{transform:none;opacity:1;animation-timing-function:ease-out}16%{transform:scale(.93);opacity:1;animation-timing-function:${GLIDE}}40%{opacity:.85}100%{transform:scale(1.6);opacity:0}}${monoCss(s, size / 150)}`;
}
