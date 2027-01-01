import { alpha, mix, readable, saturateTo } from './color.js';
import { baseCss, caption, button, monoCss, monogramHtml, scene } from './kit.js';
import { blob, mandala } from './ornament.js';

const OPEN_MS = 2200;
const CRACK = [[52, -8], [47, 12], [55, 24], [45, 37], [54, 49], [46, 61], [55, 74], [48, 88], [53, 108]];
/** `overlap` tucks one half under the other, so an unbroken seal shows no seam. */
const crackPoints = (overlap = 0) => CRACK.map(([x, y]) => `${x - overlap}% ${y}%`).join(',');

const letters = (m) => mix(m.onNight, '#FFDFA8', 0.35);

const sheet = (w, h, body) =>
  `<svg width="100%" height="100%" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true" fill="none">${body}</svg>`;

/** A fold drawn twice inside its edge, in the paper's own metal. */
const piping = (s, outer, inner) =>
  `<g stroke="${s.m.paperLine}" stroke-width="1.2"><path d="${outer}" stroke-opacity=".62" vector-effect="non-scaling-stroke"/><path d="${inner}" stroke-opacity=".3" vector-effect="non-scaling-stroke"/></g>`;

function waxSeal(s) {
  const { p } = s;
  const face = `<svg viewBox="0 0 176 176" aria-hidden="true"><path d="${blob(88, 88, 82)}" fill="${s.url('wax')}"/><path d="${blob(88, 88, 82)}" fill="${s.url('rim')}"/><circle cx="88" cy="88" r="64" fill="${s.url('dish')}"/><circle cx="88" cy="88" r="64" fill="none" stroke="${s.url('edge')}" stroke-width="3"/><circle cx="88" cy="88" r="57" fill="none" stroke="${s.m.onNight}" stroke-opacity=".2"/></svg><span aria-hidden="true" class="${p}-mono">${monogramHtml(s)}</span>`;
  const half = (side) => `<span class="${p}-half ${p}-half-${side}">${face}</span>`;
  const line = CRACK.map(([x, y]) => `${(x * 1.76).toFixed(1)} ${(y * 1.76).toFixed(1)}`).join('L');
  return `<div class="${p}-seal">${button(s, `<span class="${p}-wax">${half('b')}${half('a')}<svg class="${p}-crack" viewBox="0 0 176 176" aria-hidden="true"><path d="M${line}" fill="none" stroke="${mix(s.m.night, '#000000', 0.3)}" stroke-width="2.4"/><path d="M${line}" transform="translate(1.6 .6)" fill="none" stroke="#fff" stroke-opacity=".4"/></svg><i class="${p}-gleam"></i></span>`)}${caption(s)}</div>`;
}

function definitions(s, wax) {
  // The pressed middle is as deep as the initials on it need.
  const dish = readable(mix(wax, '#FFB9A8', 0.14), letters(s.m), mix(wax, '#120106', 0.6), 5.4);
  return `<svg width="0" height="0" aria-hidden="true"><defs>
<radialGradient id="${s.ref('wax')}" cx=".36" cy=".26" r=".82"><stop offset="0" stop-color="${mix(wax, '#FFB9A8', 0.34)}"/><stop offset=".42" stop-color="${wax}"/><stop offset="1" stop-color="${mix(wax, '#120106', 0.52)}"/></radialGradient>
<linearGradient id="${s.ref('rim')}" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".16" stop-color="#fff" stop-opacity="0"/><stop offset=".84" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient>
<radialGradient id="${s.ref('dish')}" cx=".6" cy=".74" r=".8"><stop offset="0" stop-color="${dish}"/><stop offset="1" stop-color="${mix(wax, '#120106', 0.36)}"/></radialGradient>
<linearGradient id="${s.ref('edge')}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#1a0206" stop-opacity=".6"/><stop offset=".5" stop-color="#1a0206" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity=".5"/></linearGradient></defs></svg>`;
}

function css(s) {
  const { p, m } = s;
  const shadow = m.paperIsLight ? alpha(mix(m.ink, '#3A1A08', 0.5), 0.34) : 'rgba(0,0,0,.6)';
  return `${baseCss(s, { openMs: OPEN_MS, height: 844 })}
.${p}-stage{perspective:max(1100px,calc(150*var(--w)))}
.${p}-fold{position:absolute;will-change:transform}
.${p}-cast,.${p}-cut{position:absolute;inset:0}
.${p}-side{top:0;bottom:0;width:calc(50*var(--w) + 1px)}
.${p}-side .${p}-cast{filter:drop-shadow(0 0 7px ${shadow})}
.${p}-side .${p}-cut{clip-path:polygon(0 0,100% 50%,0 100%)}
.${p}-west{left:0}
.${p}-east{right:0}
.${p}-west .${p}-cut{background:linear-gradient(90deg,${m.paperShade},${m.paper} 46%,${mix(m.paper, m.paperShade, 0.5)})}
.${p}-east .${p}-cut{background:linear-gradient(90deg,${mix(m.paper, m.paperShade, 0.5)},${m.paper} 54%,${m.paperShade});clip-path:polygon(100% 0,100% 100%,0 50%)}
.${p}-foot{left:0;right:0;bottom:0;height:calc(51*var(--h))}
.${p}-foot .${p}-cast{filter:drop-shadow(0 -5px 9px ${shadow})}
.${p}-foot .${p}-cut{background:linear-gradient(180deg,${m.paperLight},${m.paper} 52%,${m.paperShade});clip-path:polygon(0 100%,50% 0,100% 100%)}
.${p}-flap{left:0;right:0;top:0;height:calc(52.2*var(--h));transform-origin:50% 0}
.${p}-flap .${p}-cast{filter:drop-shadow(0 12px 16px ${shadow})}
.${p}-flap .${p}-cut{background:linear-gradient(180deg,${m.paperShade},${m.paper} 24%,${m.paperLight} 76%,${m.paperShade});clip-path:polygon(0 0,100% 0,50% 100%)}
.${p}-crest{position:absolute;left:50%;top:14.2%;width:calc(128*var(--u));height:calc(128*var(--u));margin-left:calc(-64*var(--u))}
.${p}-light{position:absolute;inset:0;background:radial-gradient(70% 50% at 50% 50%,rgba(255,247,226,.95),rgba(255,226,170,.5) 52%,rgba(255,214,140,0));opacity:0}
.${p}-seal{--k:min(1px,calc(100*var(--w)/340),calc(100*var(--h)/600));position:absolute;left:0;right:0;top:50%;height:0;display:flex;flex-direction:column;align-items:center;gap:calc(16*var(--k));pointer-events:none}
.${p}-seal .ov-reveal-btn{flex:none;width:calc(176*var(--k));height:calc(176*var(--k));margin-top:calc(-88*var(--k));border-radius:50%;pointer-events:auto}
.${p}-seal .${p}-tap{flex:none;color:${m.onPaper};background:linear-gradient(160deg,${m.paperLight},${m.paper});box-shadow:inset 0 1px 1px ${m.paperIsLight ? '#fff' : 'rgba(255,255,255,.3)'},inset 0 0 0 1px ${alpha(m.paperLine, 0.4)},0 12px 24px -12px ${shadow}}
.${p}-wax{position:relative;display:block;width:100%;height:100%;transition:transform .5s var(--sp)}
.ov-reveal-btn:active .${p}-wax{transform:scale(.97)}
.${p}-half{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;will-change:transform,opacity;filter:drop-shadow(0 2px 1px rgba(40,4,8,.3)) drop-shadow(0 14px 16px rgba(50,8,10,.42))}
.${p}-half svg{position:absolute;inset:0}
.${p}-half-a{clip-path:polygon(-20% -20%,${crackPoints()},-20% 120%)}
.${p}-half-b{clip-path:polygon(120% -20%,${crackPoints(2)},120% 120%)}
.${p}-mono{position:relative;color:${letters(m)};text-shadow:0 1.5px 1px rgba(30,0,6,.75),0 -1px 1px rgba(255,220,210,.16)}
.${p}-crack{position:absolute;inset:0;opacity:0;clip-path:circle(46%)}
.${p}-gleam{position:absolute;left:25%;top:12%;width:28%;height:12%;border-radius:50%;background:rgba(255,255,255,.66);filter:blur(4px);transform:rotate(-26deg)}
.is-open .${p}-wax{animation:${p}-press 420ms linear both}
.is-open .${p}-crack{animation:${p}-crack 620ms linear both}
.is-open .${p}-gleam{animation:${p}-leave 120ms linear 260ms both}
.is-open .${p}-half-a{animation:${p}-half-a 900ms linear 330ms both}
.is-open .${p}-half-b{animation:${p}-half-b 900ms linear 330ms both}
.is-open .${p}-tap{animation:${p}-leave 200ms ease-out both}
.is-open .${p}-flap{animation:${p}-flap 1150ms linear 460ms both}
.is-open .${p}-west{animation:${p}-west 1250ms var(--ss) 900ms both}
.is-open .${p}-east{animation:${p}-east 1250ms var(--ss) 900ms both}
.is-open .${p}-foot{animation:${p}-foot 1200ms linear 980ms both}
.is-open .${p}-light{animation:${p}-light 1500ms ease-out 760ms both}
@keyframes ${p}-press{0%{transform:none;animation-timing-function:ease-out}44%{transform:scale(.9);animation-timing-function:cubic-bezier(.3,1.6,.5,1)}100%{transform:scale(1.02)}}
@keyframes ${p}-crack{0%,29%{opacity:0}33%,54%{opacity:1}60%,100%{opacity:0}}
@keyframes ${p}-half-a{0%{transform:none;opacity:1;animation-timing-function:cubic-bezier(.2,.9,.4,1)}28%{transform:translate(-6%,-7%) rotate(-7deg);animation-timing-function:cubic-bezier(.5,0,.8,.6)}72%{opacity:1}100%{transform:translate(-46%,calc(56*var(--h))) rotate(-46deg);opacity:0;visibility:hidden}}
@keyframes ${p}-half-b{0%{transform:none;opacity:1;animation-timing-function:cubic-bezier(.2,.9,.4,1)}32%{transform:translate(6%,-9%) rotate(6deg);animation-timing-function:cubic-bezier(.5,0,.8,.6)}76%{opacity:1}100%{transform:translate(52%,calc(60*var(--h))) rotate(58deg);opacity:0;visibility:hidden}}
@keyframes ${p}-flap{0%{transform:none;animation-timing-function:cubic-bezier(.4,0,.5,1)}12%{transform:rotateX(-3deg);animation-timing-function:cubic-bezier(.5,0,.3,1)}100%{transform:rotateX(112deg);visibility:hidden}}
@keyframes ${p}-west{to{transform:translateX(-104%) rotate(-2deg)}}
@keyframes ${p}-east{to{transform:translateX(104%) rotate(2deg)}}
@keyframes ${p}-foot{0%{transform:none;animation-timing-function:cubic-bezier(.4,0,.6,1)}10%{transform:translateY(-1.2%);animation-timing-function:cubic-bezier(.5,0,.15,1)}100%{transform:translateY(106%)}}
@keyframes ${p}-light{0%{opacity:0;transform:scale(.6)}30%{opacity:.9}100%{opacity:0;transform:scale(1.4)}}${monoCss(s)}`;
}

export const envelope = {
  id: 'envelope',
  render(ctx) {
    const s = scene('envelope', ctx);
    const { p, m } = s;
    const wax = saturateTo(m.rich, 0.56);
    const fold = (name, side, body) => `<div class="${p}-fold ${p}-${name}${side ? ` ${p}-side` : ''}"><div class="${p}-cast"><div class="${p}-cut">${body}</div></div></div>`;
    const html = `<div class="${p}">${definitions(s, wax)}<div class="${p}-fit ${p}-stage ${p}-end"><div class="${p}-light"></div>
${fold('west', true, sheet(195, 844, piping(s, 'M0 0L195 422L0 844', 'M0 34L179 422L0 810')))}
${fold('east', true, sheet(195, 844, piping(s, 'M195 0L0 422L195 844', 'M195 34L16 422L195 810')))}
${fold('foot', false, sheet(390, 430, piping(s, 'M14 430L195 22L376 430', 'M30 430L195 58L360 430')))}
${fold('flap', false, `${sheet(390, 440, piping(s, 'M15 0L195 410L375 0', 'M30 0L195 376L360 0'))}<svg class="${p}-crest" viewBox="0 0 128 128" aria-hidden="true">${mandala(64, 64, 56, 12, m.paperLine, { opacity: 0.75 })}</svg>`)}
${waxSeal(s)}</div></div>`;
    return { html, css: css(s), openMs: OPEN_MS };
  },
};
