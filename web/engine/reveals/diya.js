import { alpha, mix } from './color.js';
import { baseCss, button, caption, metalGradient, scene, escapeHtml } from './kit.js';
import { cuspedArch } from './ornament.js';

const OPEN_MS = 2400;
/** Lamps on each side of the centre one; wide screens show them all, phones the first four. */
const SIDE_LAMPS = 9;
const STEP_MS = 95;

const range = (n) => Array.from({ length: n }, (_, i) => i);

/** Brass lamp seen from the front: bowl, rim, oil, wick and foot. */
function lampSymbols(s) {
  const { m } = s;
  const stop = (o, c, a = 1) => `<stop offset="${o}" stop-color="${c}"${a < 1 ? ` stop-opacity="${a}"` : ''}/>`;
  const body = 'M-52 0C-51 20 -34 33 -15 36L-20 46H20L15 36C34 33 51 20 52 0Z';
  const petals = range(9).map((i) => {
    const x = -36 + i * 9;
    const d = 27 - Math.abs(i - 4) * 2.6;
    return `M${x - 4.4} 10C${x - 4.6} ${d - 4} ${x - 1.4} ${d} ${x} ${d + 2}C${x + 1.4} ${d} ${x + 4.6} ${d - 4} ${x + 4.4} 10`;
  }).join('');
  return `<linearGradient id="${s.ref('cold')}" x1="0" y1="0" x2="0" y2="1">${stop(0, mix(m.metalDark, m.night, 0.5))}${stop(0.5, mix(m.metalDark, m.night, 0.72))}${stop(1, mix(m.night, '#000000', 0.3))}</linearGradient>
<linearGradient id="${s.ref('warm')}" x1="0" y1="0" x2="0" y2="1">${stop(0, m.metalShine)}${stop(0.3, m.metalLight)}${stop(0.62, m.metal)}${stop(1, m.metalDark)}</linearGradient>
<linearGradient id="${s.ref('flame')}" x1="0" y1="1" x2="0" y2="0">${stop(0, '#F2803A', 0.55)}${stop(0.16, '#FF9D2E')}${stop(0.5, '#FFC94E')}${stop(0.86, '#FFE9A6')}${stop(1, '#FFF6D8', 0.9)}</linearGradient>
<radialGradient id="${s.ref('heart')}" cx=".5" cy=".72" r=".6">${stop(0, '#FFFFFF')}${stop(0.6, '#FFF6D2')}${stop(1, '#FFE08A', 0)}</radialGradient>
<symbol id="${s.ref('unlit')}" viewBox="-60 -14 120 64"><path d="${body}" fill="${s.url('cold')}" stroke="${m.metal}" stroke-opacity=".34"/><ellipse rx="52" ry="9" fill="${mix(m.night, '#000000', 0.4)}" stroke="${m.metalLight}" stroke-opacity=".5" stroke-width="1.4"/><path d="M-1 5Q-3 -3 1 -11" stroke="${mix('#F3E3C4', m.night, 0.1)}" stroke-width="3.4" stroke-linecap="round" fill="none"/></symbol>
<symbol id="${s.ref('lit')}" viewBox="-60 -14 120 64"><path d="${body}" fill="${s.url('warm')}" stroke="${m.metalShine}" stroke-width=".8"/><path d="${petals}" fill="none" stroke="${m.metalDark}" stroke-opacity=".6" stroke-width="1.2"/><path d="M-16 37H16" stroke="${m.metalDark}" stroke-opacity=".6"/><ellipse rx="52" ry="9" fill="${mix('#7A3A08', m.metalDark, 0.4)}" stroke="${m.metalShine}" stroke-width="2"/><ellipse cy="1" rx="36" ry="5" fill="#FFCB62" fill-opacity=".7"/><path d="M-1 5Q-3 -3 1 -10" stroke="#5A2408" stroke-width="3.4" stroke-linecap="round" fill="none"/></symbol>
<symbol id="${s.ref('fire')}" viewBox="0 0 40 84"><path d="M20 0C24 20 38 38 37 58C36 74 29 83 20 83C11 83 4 74 3 58C2 38 17 22 20 0Z" fill="${s.url('flame')}"/><path d="M20 28C23 42 30 52 29 64C28 74 24 79 20 79C16 79 12 74 11 64C10 52 18 43 20 28Z" fill="${s.url('heart')}"/></symbol>`;
}

const use = (s, name, cls) => `<svg class="${s.p}-${cls}" aria-hidden="true"><use href="#${s.ref(name)}"/></svg>`;

const flame = (s) => `<span class="${s.p}-flame"><i class="${s.p}-aura"></i><span class="${s.p}-lick">${use(s, 'fire', 'fire')}</span></span>`;

const lamp = (s, cls) =>
  `<div class="${s.p}-lamp ${cls}"><i class="${s.p}-pool"></i>${use(s, 'unlit', 'brass')}${use(s, 'lit', 'brass')}${flame(s)}</div>`;

/** The alcove behind the lamps, barely there until they are lit. */
function alcove(s) {
  const { p, m } = s;
  const metal = s.url('metal');
  const arches = [[150, 296, 214, 2.4, 0.9], [166, 290, 236, 1.2, 0.5], [214, 262, 262, 1.6, 0.5], [232, 256, 284, 1, 0.3]]
    .map(([half, spring, rise, w, o]) => `<path d="${cuspedArch(195, half, spring, rise, 11)}V860M${195 - half} ${spring}V860" stroke="${metal}" stroke-width="${w}" stroke-opacity="${o}"/>`).join('');
  return `<svg class="${p}-alcove" width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid meet" aria-hidden="true" fill="none"><path fill-rule="evenodd" d="M-3000 -1600H3400V2500H-3000Z${cuspedArch(195, 150, 296, 214, 11)}V2500H45Z" fill="${mix(m.rich, m.night, 0.35)}"/>${arches}<path d="M195 0V74" stroke="${metal}" stroke-opacity=".7"/></svg>`;
}

function css(s) {
  const { p, m } = s;
  const u = (n) => `calc(${n}*var(--u))`;
  const pitchBlack = mix(m.night, '#050102', 0.72);
  const sides = range(SIDE_LAMPS).map((i) => {
    const n = i + 1;
    const k = Math.max(0.42, 0.76 - i * 0.055);
    const x = 92 + i * 62 - i * i * 0.9;
    const y = -26 - i * 15 + i * i * 0.55;
    const delay = 430 + i * STEP_MS;
    const place = (sign) => `translate(${u(Math.round(sign * x))},${u(Number(y.toFixed(1)))}) scale(${k.toFixed(3)})`;
    return `.${p}-l${n}{transform:${place(-1)}}.${p}-r${n}{transform:${place(1)}}.${p}-l${n},.${p}-r${n}{--t:${delay}ms}`;
  }).join('\n');
  const phone = range(SIDE_LAMPS).slice(4).map((i) => `.${p}-l${i + 1},.${p}-r${i + 1}`).join(',');
  return `${baseCss(s, { openMs: OPEN_MS, height: 720 })}
.${p}-dark{position:absolute;inset:0;background:radial-gradient(80% 60% at 50% 62%,${mix(m.night, m.rich, 0.5)},${mix(m.night, pitchBlack, 0.5)} 78%)}
.${p}-room{position:absolute;inset:0;overflow:hidden;opacity:.38;will-change:opacity}
.${p}-warmth{position:absolute;inset:0;background:radial-gradient(90% 60% at 50% 66%,${alpha('#FFC566', 0.5)},${alpha(mix('#C9621C', m.rich, 0.3), 0.3)} 52%,transparent);opacity:0;will-change:opacity}
.${p}-floor{position:absolute;left:0;right:0;bottom:0;height:calc(50*var(--h) - ${u(84)});background:linear-gradient(180deg,${alpha(m.metalLight, 0.16)},${alpha(pitchBlack, 0.72)} 3%,${pitchBlack});opacity:.9}
.${p}-row{position:absolute;left:50%;top:calc(50*var(--h) + ${u(112)});width:0;height:0}
.${p}-lamp{position:absolute;left:${u(-60)};top:0;width:${u(120)};height:${u(64)}}
${sides}
@container (max-aspect-ratio:3/4){${phone}{display:none}}
.${p}-l0{--t:120ms;transform:scale(1.16)}
.${p}-brass{position:absolute;inset:0;width:100%;height:100%}
.${p}-brass+.${p}-brass{opacity:0;will-change:opacity}
.${p}-pool{position:absolute;left:-60%;right:-60%;top:52%;height:86%;border-radius:50%;background:radial-gradient(closest-side,${alpha('#FFC35A', 0.55)},${alpha('#FF9A3A', 0.16)} 56%,transparent);opacity:0;will-change:opacity}
.${p}-flame{position:absolute;left:50%;top:0;width:${u(40)};height:${u(84)};margin:${u(-76)} 0 0 ${u(-20)};transform-origin:50% 96%;transform:scale(0);opacity:0;will-change:transform,opacity}
.${p}-lick{position:absolute;inset:0;transform-origin:50% 96%;animation:${p}-lick 1.15s ease-in-out infinite alternate}
.${p}-r1 .${p}-lick,.${p}-l2 .${p}-lick,.${p}-r4 .${p}-lick{animation-duration:.94s;animation-delay:-.5s}
.${p}-l1 .${p}-lick,.${p}-r3 .${p}-lick{animation-duration:1.34s;animation-delay:-.8s}
.${p}-fire{position:absolute;inset:0;width:100%;height:100%}
.${p}-aura{position:absolute;left:50%;top:56%;width:${u(210)};height:${u(210)};margin:${u(-105)} 0 0 ${u(-105)};border-radius:50%;background:radial-gradient(circle,${alpha('#FFE3A0', 0.62)},${alpha('#FFAE4A', 0.24)} 34%,${alpha('#FF8A2A', 0)} 68%)}
.${p}-names{position:absolute;left:0;right:0;top:calc(50*var(--h) - ${u(176)});padding:0 11%;text-align:center;font-family:var(--heading,"Cinzel","Playfair Display",Georgia,serif);font-weight:600;font-size:calc(25*var(--u)/var(--tz,1));line-height:1.24;color:${m.metalLight};text-wrap:balance;overflow-wrap:anywhere}
.${p}-names span{display:block}
.${p}-names i{display:block;font-style:normal;font-size:.72em;line-height:1.3}
.${p}-dim{opacity:.72}
.${p}-bright{opacity:0;color:${m.metalShine};text-shadow:0 0 ${u(22)} ${alpha('#FFBE55', 0.75)};will-change:opacity}
.${p}-touch{position:absolute;left:0;right:0;top:calc(50*var(--h) + ${u(110)});height:0;display:flex;flex-direction:column;align-items:center;gap:${u(66)};pointer-events:none}
.${p}-touch .ov-reveal-btn{flex:none;width:max(96px,${u(132)});height:max(96px,${u(132)});margin-top:calc(-1*max(48px,${u(66)}) - ${u(8)});border-radius:50%;pointer-events:auto}
.${p}-touch .${p}-tap{flex:none}
.${p}-ember{position:absolute;left:50%;top:50%;width:${u(8)};height:${u(8)};margin:${u(7)} 0 0 ${u(-4)};border-radius:50%;background:#FF9A44;box-shadow:0 0 ${u(10)} ${u(4)} ${alpha('#FF8A2A', 0.6)},0 0 ${u(70)} ${u(34)} ${alpha('#FFA54A', 0.2)};animation:${p}-breathe 1.3s ease-in-out infinite alternate}
.${p}-ripple{position:absolute;left:50%;top:50%;width:${u(104)};height:${u(104)};margin:${u(-41)} 0 0 ${u(-52)};border-radius:50%;border:1.5px solid ${alpha(m.metalLight, 0.7)};animation:${p}-ripple 2.6s ease-out infinite}
.${p}-ripple+.${p}-ripple{animation-delay:-1.3s}
.${p}-flood{position:absolute;left:50%;top:calc(50*var(--h) + ${u(80)});width:calc(130*max(var(--w),var(--h)));height:calc(130*max(var(--w),var(--h)));margin:calc(-65*max(var(--w),var(--h))) 0 0 calc(-65*max(var(--w),var(--h)));border-radius:50%;background:radial-gradient(circle,#FFF6DC 0,#FFE2A2 26%,${alpha('#FFC35E', 0.86)} 44%,${alpha('#FF9A3A', 0)} 70%);transform:scale(.1);opacity:0;will-change:transform,opacity}
.is-open .${p}-touch{animation:${p}-leave 200ms ease-out both}
.is-open .${p}-flame{animation:${p}-light 620ms var(--sp) var(--t) both}
.is-open .${p}-brass+.${p}-brass,.is-open .${p}-pool{animation:${p}-show 420ms ease-out calc(var(--t) + 60ms) both}
.is-open .${p}-warmth,.is-open .${p}-bright{animation:${p}-show 1100ms ease-out 260ms both}
.is-open .${p}-room{animation:${p}-room 1100ms ease-out 260ms both}
.is-open .${p}-flood{animation:${p}-flood 1180ms linear 1180ms both}
.is-open .${p}-scene{animation:${p}-leave 360ms ease-in-out 1640ms both}
@keyframes ${p}-lick{0%{transform:scale(1,1) skewX(0deg)}30%{transform:scale(.94,1.05) skewX(2.4deg)}60%{transform:scale(1.04,.95) skewX(-2deg)}100%{transform:scale(.97,1.03) skewX(1deg)}}
@keyframes ${p}-light{0%{transform:scale(0);opacity:0}12%{opacity:1}100%{transform:none;opacity:1}}
@keyframes ${p}-show{to{opacity:1}}
@keyframes ${p}-room{to{opacity:.85}}
@keyframes ${p}-ripple{0%{transform:scale(.45);opacity:0}25%{opacity:.8}100%{transform:scale(1.35);opacity:0}}
@keyframes ${p}-flood{0%{transform:scale(.1);opacity:0;animation-timing-function:cubic-bezier(.5,0,.4,1)}42%{transform:scale(1.15);opacity:1;animation-timing-function:ease-in-out}100%{transform:scale(1.5);opacity:0;visibility:hidden}}`;
}

export const diya = {
  id: 'diya',
  render(ctx) {
    const s = scene('diya', ctx);
    const { p } = s;
    const names = s.names.map((n) => `<span>${escapeHtml(n)}</span>`).join(`<i>${ctx.lang === 'hi' ? 'और' : '&amp;'}</i>`);
    const sides = range(SIDE_LAMPS).reverse().map((i) => lamp(s, `${p}-l${i + 1}`) + lamp(s, `${p}-r${i + 1}`)).join('');
    const html = `<div class="${p}"><svg width="0" height="0" aria-hidden="true"><defs>${metalGradient(s)}${lampSymbols(s)}</defs></svg><div class="${p}-fit ${p}-end"><div class="${p}-fit ${p}-scene"><div class="${p}-dark"></div><div class="${p}-room">${alcove(s)}</div><div class="${p}-floor"></div><div class="${p}-warmth"></div><div class="${p}-names ${p}-dim" aria-hidden="true">${names}</div><div class="${p}-names ${p}-bright" aria-hidden="true">${names}</div><div class="${p}-row">${sides}${lamp(s, `${p}-l0`)}</div></div><div class="${p}-flood"></div><div class="${p}-touch">${button(s, `<i class="${p}-ripple"></i><i class="${p}-ripple"></i><i class="${p}-ember"></i>`)}${caption(s)}</div></div></div>`;
    return { html, css: css(s), openMs: OPEN_MS };
  },
};
