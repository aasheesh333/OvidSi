import { alpha, mix } from './color.js';
import { baseCss, flash, flashCss, metalGradient, scene, seal, sealCss } from './kit.js';

const OPEN_MS = 2300;
const STRIPS = 7;
const SWAG = 130;

/** One swag of the pelmet: gathered velvet, a fringe along its hem and a tassel where swags meet. */
function swag(s) {
  const { m } = s;
  const arc = (y, inset) => `M${inset} ${4 + inset * 0.4}C${30 + inset * 0.3} ${y} ${100 - inset * 0.3} ${y} ${SWAG - inset} ${4 + inset * 0.4}`;
  const hem = `M0 0V16C26 108 104 108 130 16V0Z`;
  const folds = [[34, 20], [54, 15], [74, 10], [94, 5]]
    .map(([y, i]) => `<path d="${arc(y, i)}" stroke="${m.night}" stroke-opacity=".6" stroke-width="7"/><path d="${arc(y + 9, i)}" stroke="${mix(m.rich, '#FFD0B8', 0.5)}" stroke-opacity=".3" stroke-width="4"/>`).join('');
  const fringe = 'M0 17C26 109 104 109 130 17';
  const tassel = `<g stroke="none" fill="${s.url('metal')}"><circle cx="0" cy="20" r="6.5"/><path d="M-5 26H5L6.5 33H-6.5Z"/><path d="M-6.5 34H6.5L9 66C4 69 -4 69 -9 66Z"/></g><path d="M-4 36L-5.5 66M0 36V68M4 36L5.5 66" stroke="${m.metalDark}" stroke-opacity=".6"/>`;
  return `<pattern id="${s.ref('swag')}" width="${SWAG}" height="130" patternUnits="userSpaceOnUse"><path d="${hem}" fill="${s.url('swagfill')}"/><g fill="none" filter="${s.url('soft')}">${folds}</g><g fill="none"><path d="${fringe}" transform="translate(0 7)" stroke="${s.url('metal')}" stroke-width="11" stroke-dasharray="1.7 1"/><path d="${fringe}" stroke="${s.url('metal')}" stroke-width="3.6"/></g><g>${tassel}</g><g transform="translate(${SWAG} 0)">${tassel}</g></pattern>`;
}

function definitions(s) {
  const { m } = s;
  return `<defs>${metalGradient(s)}<linearGradient id="${s.ref('swagfill')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(m.rich, m.night, 0.6)}"/><stop offset=".7" stop-color="${mix(m.rich, '#FF9C88', 0.12)}"/><stop offset="1" stop-color="${mix(m.rich, m.night, 0.35)}"/></linearGradient><filter id="${s.ref('soft')}" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.7"/></filter>${swag(s)}</defs>`;
}

const drape = (s, side) =>
  `<div class="${s.p}-drape ${s.p}-${side}">${Array.from({ length: STRIPS }, (_, i) => `<div class="${s.p}-strip ${s.p}-s${i}"></div>`).join('')}</div>`;

function css(s) {
  const { p, m } = s;
  const u = (n) => `calc(${n}*var(--u))`;
  const sheen = mix(m.rich, '#FFC4AE', 0.36);
  const step = 50 / (STRIPS - 0.5);
  const fringe = `linear-gradient(180deg,${m.metalDark},${m.metalShine} 14%,${m.metal} 26%,${m.metalDark} 32%,${alpha(m.metalDark, 0)} 33%) 0 100%/100% ${u(34)} no-repeat,repeating-linear-gradient(90deg,${m.metalDark} 0,${m.metalLight} ${u(2)},${m.metal} ${u(4)}) 0 100%/100% ${u(30)} no-repeat`;
  const velvet = `linear-gradient(90deg,${mix(m.rich, m.night, 0.86)} 0,${mix(m.rich, m.night, 0.3)} 18%,${sheen} 46%,${m.rich} 62%,${mix(m.rich, m.night, 0.5)} 84%,${mix(m.rich, m.night, 0.9)}) 0 0/${u(33)} 100% round`;
  const gather = Array.from({ length: STRIPS }, (_, i) => {
    const shift = (-step * i * 0.76).toFixed(2);
    const lag = (STRIPS - 1 - i) * 55;
    return `.${p}-s${i}{left:calc(${(step * i).toFixed(2)}*var(--w));--x:calc(${shift}*var(--w))}.is-open .${p}-s${i}{animation-delay:${150 + lag}ms;animation-duration:${1750 - lag}ms}`;
  }).join('\n');
  return `${baseCss(s, { openMs: OPEN_MS })}${flashCss(s, { delay: 120, duration: 1700, size: 680 })}${sealCss(s)}
.${p}-drape{position:absolute;top:0;bottom:0;left:0;width:calc(50*var(--w));transform-origin:50% 0;will-change:transform}
.${p}-mirror{position:absolute;inset:0;transform:scaleX(-1)}
.${p}-strip{position:absolute;top:-2px;bottom:-2px;width:calc(${(step * 1.06).toFixed(2)}*var(--w));transform-origin:0 0;will-change:transform;background:linear-gradient(180deg,${alpha(m.night, 0.62)},transparent 26%,transparent 72%,${alpha(m.night, 0.55)}) 0 0/100% calc(100% - ${u(34)}) no-repeat,${fringe},${velvet}}
.${p}-s${STRIPS - 1}{width:calc(${(step * 0.5).toFixed(2)}*var(--w) + 1px)}
.${p}-s${STRIPS - 1}::after{content:"";position:absolute;right:0;top:0;bottom:0;width:${u(7)};background:linear-gradient(90deg,${m.metalDark},${m.metalShine} 45%,${m.metal} 70%,${m.metalDark});box-shadow:${u(-3)} 0 ${u(6)} ${alpha(m.night, 0.5)}}
${gather}
.${p}-s0::before{content:"";position:absolute;right:99%;top:0;bottom:0;width:calc(40*var(--w));background:inherit}
.${p}-pelmet{position:absolute;left:0;right:0;top:-1px;height:${u(130)};will-change:transform}
.${p}-pelmet svg{filter:drop-shadow(0 8px 10px ${alpha(m.night, 0.75)})}
.is-open .${p}-strip{animation:${p}-gather 1700ms linear both}
.is-open .${p}-left{animation:${p}-sway 2200ms linear 60ms both}
.is-open .${p}-pelmet{animation:${p}-lift 1100ms linear 1080ms both}
@keyframes ${p}-gather{0%{transform:none;animation-timing-function:cubic-bezier(.58,0,.3,1)}68%{transform:translateX(calc(var(--x)*1.05)) scaleX(.5);animation-timing-function:ease-in-out}84%{transform:translateX(calc(var(--x)*.965)) scaleX(.62);animation-timing-function:ease-in-out}100%{transform:translateX(var(--x)) scaleX(.56)}}
@keyframes ${p}-sway{0%{transform:none;animation-timing-function:ease-out}7%{transform:translateX(calc(.9*var(--w)));animation-timing-function:cubic-bezier(.4,0,.5,1)}34%{transform:skewX(5deg);animation-timing-function:ease-in-out}58%{transform:skewX(-1.6deg);animation-timing-function:ease-in-out}72%{transform:skewX(.5deg);animation-timing-function:cubic-bezier(.6,0,.7,.6)}100%{transform:translateX(calc(-34*var(--w))) skewX(2deg)}}
@keyframes ${p}-lift{0%{transform:none;animation-timing-function:cubic-bezier(.4,0,.6,1)}22%{transform:translateY(5%);animation-timing-function:cubic-bezier(.6,0,.6,1)}100%{transform:translateY(-115%)}}`;
}

export const curtain = {
  id: 'curtain',
  render(ctx) {
    const s = scene('curtain', ctx);
    const { p } = s;
    const pelmet = `<div class="${p}-pelmet"><svg width="100%" height="100%" viewBox="0 0 390 130" aria-hidden="true">${definitions(s)}<rect x="-1950" width="4290" height="130" fill="${s.url('swag')}"/></svg></div>`;
    const html = `<div class="${p}"><div class="${p}-fit ${p}-end">${flash(s)}${drape(s, 'left')}<div class="${p}-mirror">${drape(s, 'left')}</div>${pelmet}${seal(s)}</div></div>`;
    return { html, css: css(s), openMs: OPEN_MS };
  },
};
