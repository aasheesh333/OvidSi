import { alpha, mix } from './color.js';
import { baseCss, flash, flashCss, metalCss, metalGradient, RING_MASK, scene, seal, sealCss } from './kit.js';
import { mandala } from './ornament.js';

const OPEN_MS = 1900;
const ARCH = 'M36 430V214C36 172 52 166 58 144C78 138 82 112 104 92C126 112 130 138 150 144C156 166 172 172 172 214V430Z';
const ARCH_INNER = 'M47 419V218C47 182 63 176 67 154C86 148 88 126 104 109C120 126 122 148 141 154C145 176 161 182 161 218V419Z';

function definitions(s) {
  const { m } = s;
  const metal = s.url('metal');
  const lamp = mix('#F0943A', m.accent, 0.2);
  return `<svg class="${s.p}-defs" width="0" height="0" aria-hidden="true"><defs>${metalGradient(s)}
<radialGradient id="${s.ref('lamp')}" gradientUnits="userSpaceOnUse" cx="104" cy="330" r="230"><stop offset="0" stop-color="#FFE09A"/><stop offset=".45" stop-color="${lamp}" stop-opacity=".78"/><stop offset="1" stop-color="${mix(lamp, m.night, 0.7)}" stop-opacity=".5"/></radialGradient>
<pattern id="${s.ref('jali')}" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="translate(5 2)"><path d="M9 0L18 9L9 18L0 9ZM9 5L13 9L9 13L5 9Z" fill="none" stroke="${mix(m.rich, '#140402', 0.5)}" stroke-width="2.2"/></pattern>
<symbol id="${s.ref('arch')}" viewBox="36 90 136 342" preserveAspectRatio="none"><g fill="none" stroke="${metal}"><path d="${ARCH}" fill="${s.url('lamp')}" stroke="none"/><path d="${ARCH}" fill="${s.url('jali')}" stroke-width="3"/><path d="${ARCH_INNER}" stroke-opacity=".4"/></g></symbol>
<symbol id="${s.ref('wheel')}" viewBox="0 0 130 130">${mandala(65, 65, 54, 16, metal, { width: 1.7 })}${mandala(65, 65, 34, 12, metal, { width: 1.3 })}</symbol>
<symbol id="${s.ref('boss')}" viewBox="0 0 30 30">${mandala(15, 15, 12.6, 8, metal, { width: 1.2 })}</symbol></defs></svg>`;
}

function panel(s, extra = '') {
  const { p } = s;
  const use = (name, cls) => `<svg class="${p}-${cls}" aria-hidden="true"><use href="#${s.ref(name)}"/></svg>`;
  return `<div class="${p}-panel${extra}"><i class="${p}-ring"></i>${use('arch', 'arch')}<div class="${p}-chest"><i class="${p}-ring"></i>${use('boss', 'boss')}${use('wheel', 'wheel')}${use('boss', 'boss')}</div><i class="${p}-studs"></i></div>`;
}

const leaf = (s, side) =>
  `<div class="${s.p}-leaf ${s.p}-${side}"><div class="${s.p}-row">${panel(s)}${panel(s, ` ${s.p}-wide`).repeat(4)}</div><i class="${s.p}-shade"></i></div>`;

function css(s) {
  const { p, m } = s;
  const u = (n) => `calc(${n}*var(--u))`;
  const wood = `linear-gradient(90deg,rgba(10,1,4,.3),rgba(255,220,170,.12) 38%,rgba(10,1,4,.34)),${m.rich}`;
  return `${baseCss(s, { openMs: OPEN_MS })}${flashCss(s, { duration: 1600 })}${sealCss(s)}
.${p}-stage{perspective:max(1200px,calc(250*var(--w)))}
.${p}-leaf{position:absolute;top:0;bottom:0;width:calc(50*var(--w) + .5px);background:${m.night};box-shadow:0 0 22px rgba(10,0,4,.5);will-change:transform;backface-visibility:hidden}
.${p}-left{left:0;transform-origin:0 50%}
.${p}-right{right:0;transform-origin:100% 50%}
.${p}-row{position:absolute;inset:0;display:flex;flex-direction:row-reverse;overflow:hidden}
.${p}-right .${p}-row{transform:scaleX(-1)}
.${p}-panel{position:relative;flex:none;width:${u(195)};height:100%;padding:${u(62)} ${u(32)} ${u(40)} ${u(27)};display:flex;flex-direction:column;gap:${u(34)};background:${wood}}
.${p}-wide{display:none}
@container (min-aspect-ratio:57/100){.${p}-wide{display:flex}}
.${p}-ring{position:absolute;inset:0;border-radius:${u(14)};padding:${u(2.4)};background:${metalCss(m)};${RING_MASK};filter:drop-shadow(0 1.5px 1px ${alpha(m.night, 0.9)})}
.${p}-panel>.${p}-ring{inset:${u(18)} ${u(19)} ${u(18)} ${u(14)}}
.${p}-arch{flex:338 1 0;min-height:0;width:100%;filter:drop-shadow(0 1.5px 1px ${alpha(m.night, 0.85)}) drop-shadow(0 -.6px 0 ${alpha(m.metalShine, 0.4)})}
.${p}-chest{position:relative;flex:310 1 0;min-height:0;margin:0 ${u(3)};display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:${u(18)} 0;border-radius:${u(14)};background:${alpha(m.night, 0.42)};box-shadow:inset 0 ${u(6)} ${u(18)} ${alpha(m.night, 0.6)}}
.${p}-chest::after{content:"";position:absolute;inset:${u(8)};border-radius:${u(10)};border:1px solid ${alpha(m.metalLight, 0.3)}}
.${p}-wheel{width:${u(124)};height:${u(124)}}
.${p}-boss{width:${u(30)};height:${u(30)}}
.${p}-studs{position:absolute;right:${u(3)};top:0;bottom:0;width:${u(10)};background:radial-gradient(circle at 45% 38%,${m.metalShine} 0,${m.metal} ${u(2.4)},${m.metalDark} ${u(4)},transparent ${u(4.5)}) 0 0/100% ${u(46)}}
.${p}-row>.${p}-panel:first-child::after{content:"";position:absolute;right:0;top:0;bottom:0;width:${u(3)};background:linear-gradient(90deg,${m.metalDark},${m.metalShine})}
.${p}-seam{position:absolute;left:50%;top:0;bottom:0;width:${u(26)};margin-left:${u(-13)};background:radial-gradient(closest-side,rgba(255,236,186,.9),rgba(255,206,120,.28) 46%,rgba(255,206,120,0));animation:${p}-breathe 2.2s ease-in-out infinite alternate}
.${p}-shade{position:absolute;inset:0;opacity:0;background:linear-gradient(90deg,rgba(6,0,2,.9),rgba(6,0,2,.2))}
.${p}-right .${p}-shade{transform:scaleX(-1)}
.is-open .${p}-left{animation:${p}-left 1700ms linear 110ms both}
.is-open .${p}-right{animation:${p}-right 1700ms linear 110ms both}
.is-open .${p}-shade{animation:${p}-shade 1500ms ease-in 200ms both}
.is-open .${p}-seam{animation:${p}-seam 1100ms ease-out both}
@keyframes ${p}-left{0%{transform:none;animation-timing-function:cubic-bezier(.4,0,.6,1)}9%{transform:rotateY(1.6deg);animation-timing-function:var(--ss)}100%{transform:rotateY(-98deg) translateX(-10%)}}
@keyframes ${p}-right{0%{transform:none;animation-timing-function:cubic-bezier(.4,0,.6,1)}9%{transform:rotateY(-1.6deg);animation-timing-function:var(--ss)}100%{transform:rotateY(98deg) translateX(10%)}}
@keyframes ${p}-shade{to{opacity:.72}}
@keyframes ${p}-seam{45%{opacity:1;transform:scaleX(4)}100%{opacity:0;transform:scaleX(13)}}`;
}

export const doors = {
  id: 'doors',
  render(ctx) {
    const s = scene('doors', ctx);
    const html = `<div class="${s.p}">${definitions(s)}<div class="${s.p}-fit ${s.p}-stage ${s.p}-end">${flash(s)}${leaf(s, 'left')}${leaf(s, 'right')}<i class="${s.p}-seam"></i>${seal(s)}</div></div>`;
    return { html, css: css(s), openMs: OPEN_MS };
  },
};
