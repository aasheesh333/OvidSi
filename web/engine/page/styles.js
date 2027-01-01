// The fixed part of the style sheet. Everything that changes with the template is a variable set by theme.js.
// Cards are translucent without backdrop-filter: what lies behind them is already blurred. Only .ov-float uses it.

import { RING_MASK } from '../reveals/kit.js';
import { SETTLE, SPRING } from '../reveals/motion.js';

export const BASE_CSS = `
:root{--sp:cubic-bezier(.3,1.45,.5,1);--ss:cubic-bezier(.22,1,.36,1);--go:cubic-bezier(.22,1,.36,1);--lh:1.6;--tight:1.18;--sat:env(safe-area-inset-top,0px);--sab:env(safe-area-inset-bottom,0px)}
@supports (transition-timing-function:linear(0,1)){:root{--sp:${SPRING};--ss:${SETTLE}}}
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%;background:var(--deep);scrollbar-width:none;overscroll-behavior-y:none;scroll-padding:16px 0 calc(92px + var(--sab))}
html::-webkit-scrollbar{display:none}
body{margin:0;color:var(--body);font:400 15px/var(--lh) var(--sans);-webkit-font-smoothing:antialiased;overflow-x:clip;overflow-wrap:anywhere;-webkit-tap-highlight-color:transparent}
h1,h2,h3,p,dl,dd,ol,ul,figure{margin:0;padding:0}ol,ul{list-style:none}
button,input,textarea{font:inherit;color:inherit;letter-spacing:inherit}button{cursor:pointer;border:0;background:none;padding:0}
a{color:inherit;text-decoration:none}a,button,label{touch-action:manipulation}img,svg,canvas{display:block}svg{flex:none}
:focus-visible{outline:2.5px solid var(--focus,var(--ink));outline-offset:3px}
[tabindex="-1"]:focus{outline:none}
.ov-vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
html.is-locked,html.is-locked body{overflow:hidden}
.ov-probe{position:absolute;visibility:hidden;font-size:100px;line-height:1}

.ov-bg{position:fixed;left:0;top:0;width:100%;height:100vh;height:100lvh;overflow:hidden;isolation:isolate;transform:translateZ(0);contain:strict}
.ov-bg img{position:absolute;left:-6%;top:-6%;width:112%;height:112%;object-fit:cover}
.ov-bg .ov-soft{left:-14%;top:-14%;width:128%;height:128%;filter:blur(26px) saturate(1.4)}
.ov-bg::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,var(--wash-a),var(--wash-b));mix-blend-mode:multiply}
.ov-tint{position:absolute;inset:0;mix-blend-mode:color;pointer-events:none}

.ov-page{position:relative;width:min(100%,480px);margin:0 auto}
.ov-hero{position:relative;height:calc(560*var(--u));margin-bottom:calc(-146*var(--u));overflow:hidden;-webkit-mask-image:linear-gradient(#000 76%,transparent);mask-image:linear-gradient(#000 76%,transparent)}
.ov-stage{position:absolute;inset:0;transform-origin:50% 46%}
.ov-layer{position:absolute;inset:0;will-change:transform}
.ov-layer img{width:100%;height:100%;object-fit:cover}
.ov-names{position:absolute;text-align:center;will-change:transform}
.ov-names>div{transform:translate(-50%,-50%)}
.ov-name{font-family:var(--display);font-weight:600;color:var(--name);text-shadow:0 0 .7em var(--name-glow),0 0 .25em var(--name-glow)}
.ov-name span{display:block;white-space:nowrap}
.ov-amp{display:flex;white-space:nowrap;font-style:normal;align-items:center;justify-content:center;gap:.5em;font-size:.6em;line-height:1.35;color:var(--name-accent);text-transform:none}
.ov-amp::before,.ov-amp::after{content:"";flex:0 1 2.4em;height:1px;background:linear-gradient(90deg,transparent,currentColor)}
.ov-amp::after{transform:scaleX(-1)}
.ov-headline{margin-top:calc(8*var(--u));font-family:var(--heading);font-weight:500;line-height:1.35;color:var(--name);text-shadow:0 0 .8em var(--name-glow),0 0 .3em var(--name-glow);text-wrap:balance}
@media (min-width:481px){.ov-page{box-shadow:0 0 90px 10px rgba(0,0,0,.4),0 0 0 100vw var(--aside)}}

@keyframes ov-lag{to{transform:translate3d(0,calc(560*var(--u)*var(--k)),0)}}
@supports (animation-timeline:scroll()){.ov-lag{animation:ov-lag linear both;animation-timeline:scroll(root);animation-range:0 calc(560*var(--u))}}
@keyframes ov-sway{from{transform:rotate(-.9deg)}to{transform:rotate(.9deg)}}
@keyframes ov-float{from{transform:translateY(-5px)}to{transform:translateY(6px)}}
@keyframes ov-glow{from{opacity:.62}to{opacity:1}}
@keyframes ov-twinkle{0%,100%{opacity:1}35%{opacity:.45}55%{opacity:.9}75%{opacity:.6}}
@keyframes ov-drift{from{transform:translateX(-9px)}to{transform:translateX(9px)}}
.ov-sway{transform-origin:50% 0;animation:ov-sway 7s ease-in-out infinite alternate}
.ov-float-anim{animation:ov-float 6.5s ease-in-out infinite alternate}
.ov-glow{animation:ov-glow 3.4s ease-in-out infinite alternate}
.ov-twinkle{animation:ov-twinkle 4.6s ease-in-out infinite}
.ov-drift{animation:ov-drift 15s ease-in-out infinite alternate}
.is-away .ov-stage img{animation-play-state:paused}

.ov-main{position:relative;padding:0 12px;display:flex;flex-direction:column;gap:12px}
.ov-card,.ov-glass,.ov-gold,.ov-disc{position:relative;isolation:isolate}
.ov-card{border-radius:38px;padding:26px 20px;color:var(--body);background:linear-gradient(160deg,var(--card-a),var(--card-b));box-shadow:inset 0 1px 1px var(--gloss),inset 0 -14px 20px -16px var(--gloss-low),0 20px 40px -22px rgba(30,8,8,.5)}
.ov-glass{border-radius:38px;color:var(--glass-ink);background:var(--glass);box-shadow:inset 0 1px 1px rgba(255,255,255,.35),inset 0 -14px 22px -18px rgba(255,214,170,.55),0 22px 44px -18px rgba(12,2,6,.7)}
.ov-gold{color:#3A1A05;background:linear-gradient(170deg,#FFEABA,#E2B25E 55%,#F4CE84);box-shadow:inset 0 1.5px 1px rgba(255,255,255,.95),inset 0 -10px 16px -8px rgba(255,248,226,.85),inset 0 10px 18px -12px rgba(120,70,10,.5),0 14px 26px -12px rgba(214,160,70,.65)}
.ov-card::before,.ov-glass::before,.ov-gold::before,.ov-disc::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1.2px;background:conic-gradient(from 285deg,var(--ring-hi),var(--ring-lo) 12%,rgba(255,255,255,.08) 34%,var(--ring-hi) 50%,rgba(255,255,255,.18) 62%,rgba(255,255,255,.1) 84%,var(--ring-hi));${RING_MASK};pointer-events:none;z-index:3}
.ov-h{font-family:var(--heading);font-weight:600;font-size:calc(25px*var(--hs));line-height:var(--tight);color:var(--ink);text-align:center;text-wrap:balance}
.ov-h-s{font-size:calc(21px*var(--hs));text-align:left}
.ov-label{font-size:13px;font-weight:600;line-height:1.4;color:var(--ink)}
.ov-orn{width:100%;display:flex;align-items:center;justify-content:center;gap:12px;color:var(--accent)}
.ov-orn::before,.ov-orn::after{content:"";flex:0 1 64px;height:1px;background:linear-gradient(90deg,transparent,currentColor)}
.ov-orn::after{transform:scaleX(-1)}
.ov-press{transition:transform .6s var(--sp),filter .3s}
.ov-press:active{transform:scale(1.05);filter:brightness(1.12)}
.ov-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:50px;padding:10px 14px;border-radius:25px;font-size:15px;font-weight:600;line-height:1.25;text-align:center}
.ov-btn-fill{color:var(--on-fill);background:linear-gradient(175deg,var(--fill-hi),var(--fill) 60%);box-shadow:inset 0 1px 1px rgba(255,255,255,.5),inset 0 -10px 14px -10px rgba(255,255,255,.45),0 14px 24px -12px rgba(30,8,8,.6)}
.ov-btn-soft{color:var(--ink);background:var(--field);box-shadow:inset 0 1px 0 var(--gloss),0 8px 18px -12px rgba(30,8,8,.5)}

.ov-intro{padding:28px 22px 24px;display:flex;flex-direction:column;align-items:center;gap:16px;text-align:center}
.ov-blessing{font-family:var(--heading);font-weight:500;font-size:calc(18px*var(--hs));line-height:1.45;color:var(--ink);text-wrap:balance}
.ov-welcome{max-width:34em;text-wrap:pretty}
.ov-date{width:100%;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:0 14px;margin:2px 0;color:var(--ink)}
.ov-lead{grid-column:1/-1;margin-bottom:5px;font-family:var(--heading);font-weight:600;font-size:calc(20px*var(--hs));line-height:var(--tight)}
.ov-date-side{padding:9px 0;font-size:14px;font-weight:600;line-height:1.35;border:solid var(--line);border-width:1px 0}
.ov-date-mid{min-width:96px}
.ov-date-mid b{display:block;font-family:var(--heading);font-weight:600;font-size:calc(56px*var(--hs));line-height:1;font-feature-settings:"lnum"}
.ov-date-mid span{display:block;font-size:14px;font-weight:600;line-height:1.5}
@media (max-width:359px){.ov-date{gap:0 8px}.ov-date-side{font-size:12.5px}.ov-date-mid{min-width:78px}.ov-date-mid b{font-size:calc(48px*var(--hs))}.ov-events li{gap:0 11px}.ov-events{padding-left:16px;padding-right:14px}}
.ov-venue{font-size:15px;font-weight:600;line-height:1.45;color:var(--ink);text-wrap:balance}
.ov-venue svg{display:inline-block;margin:-3px 7px 0 0;vertical-align:middle}
.ov-actions{width:100%;display:flex;flex-wrap:wrap;gap:10px}
.ov-actions>*{flex:1 0 auto;max-width:100%}

.ov-portrait{padding:10px}
.ov-portrait img{width:100%;height:auto;aspect-ratio:4/5;object-fit:cover;border-radius:29px;background:var(--well)}
.ov-arched .ov-portrait,.ov-arched .ov-portrait img{border-top-left-radius:50% 40%;border-top-right-radius:50% 40%}
.ov-families{display:flex;flex-direction:column;gap:14px;text-align:center}
.ov-family b{display:block;font-family:var(--heading);font-weight:600;font-size:calc(20px*var(--hs));line-height:1.35;color:var(--ink)}

.ov-count{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:12px 0}
.ov-count-label{grid-column:1/-1;justify-self:center;margin-bottom:4px}
.ov-pill{display:inline-block;padding:8px 18px;border-radius:20px;text-align:center}
.ov-disc{aspect-ratio:1;width:100%;max-width:92px;overflow-wrap:normal;justify-self:center;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;background:linear-gradient(160deg,var(--card-a),var(--card-b));box-shadow:inset 0 1px 1px var(--gloss),inset 0 -14px 20px -16px var(--gloss-low),0 16px 30px -18px rgba(30,8,8,.55)}
.ov-disc b{font-size:clamp(21px,7vw,28px);font-weight:700;line-height:1;color:var(--ink);font-variant-numeric:tabular-nums}
.ov-disc span{font-size:12.5px;font-weight:600;line-height:1.3}
.ov-count-done{grid-column:1/-1}

.ov-scratch{display:grid;min-height:150px;padding:0;overflow:hidden;touch-action:pan-y pinch-zoom}
.ov-scratch:not(.is-clear){-webkit-user-select:none;user-select:none}
.ov-scratch-under,.ov-foil-btn{grid-area:1/1;min-width:0}
.ov-scratch-under{padding:20px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center}
.ov-scratch-date{font-family:var(--heading);font-weight:600;font-size:calc(29px*var(--hs));line-height:1.25;color:var(--ink);transition:transform .9s var(--sp)}
.ov-foil{position:absolute;inset:0;width:100%;height:100%;border-radius:inherit;transition:opacity .7s ease-out,transform .9s var(--ss),filter .7s}
.ov-foil-btn{position:relative;isolation:isolate;display:grid;place-items:center;padding:20px 60px;border-radius:38px;color:#3A1A05;font-size:15px;font-weight:700;line-height:1.35;text-wrap:balance;transition:opacity .3s;touch-action:pan-y pinch-zoom}
.ov-foil-btn:focus-visible{outline:3px solid #3A1A05;outline-offset:-8px}
@keyframes ov-sheen{0%,55%{transform:translateX(-100%)}100%{transform:translateX(100%)}}
.ov-foil-btn::after{content:"";position:absolute;z-index:-1;inset:0;background:linear-gradient(105deg,transparent 38%,rgba(255,255,255,.55) 50%,transparent 62%);animation:ov-sheen 5.5s ease-in-out infinite}
.ov-scratch.is-rubbed .ov-foil-btn{opacity:0}
.ov-scratch.is-clear .ov-foil{opacity:0;transform:scale(1.06);filter:blur(7px);pointer-events:none}
.ov-scratch:not(.is-clear) .ov-scratch-date{transform:scale(.94)}
.ov-fleck{position:absolute;left:0;top:0;width:7px;height:7px;border-radius:2px 5px 3px 6px;background:linear-gradient(135deg,#FFEDBE,#C48F3A);pointer-events:none}

.ov-events{display:flex;flex-direction:column;gap:20px}
.ov-events ol{display:flex;flex-direction:column;gap:18px;position:relative}
.ov-events li{display:grid;grid-template-columns:56px 1fr auto;gap:0 14px;align-items:center;position:relative}
.ov-events li+li::before{content:"";position:absolute;left:27.5px;top:-18px;height:18px;border-left:1.5px dotted var(--accent)}
.ov-chip{min-width:56px;min-height:60px;padding:6px 4px;border-radius:22px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;color:var(--on-fill);background:linear-gradient(175deg,var(--fill-hi),var(--fill) 60%);box-shadow:inset 0 1px 1px rgba(255,255,255,.5),inset 0 -10px 14px -10px rgba(255,255,255,.5)}
.ov-chip b{font-size:21px;font-weight:700;line-height:1}.ov-chip span{font-size:12px;font-weight:600;line-height:1.2}
.ov-event-t{font-size:16px;font-weight:700;line-height:1.3;color:var(--ink)}
.ov-event p{font-size:14px;line-height:1.5}
.ov-round{width:44px;height:44px;border-radius:22px;display:grid;place-items:center;color:var(--ink);background:var(--field);box-shadow:inset 0 1px 0 var(--gloss),0 8px 16px -10px rgba(30,8,8,.5)}

.ov-story{display:flex;flex-direction:column;gap:12px;text-align:center}
.ov-story p:not(.ov-h){text-wrap:pretty}
.ov-gallery{padding:24px 10px 10px;display:flex;flex-direction:column;gap:18px}
.ov-shots{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}
.ov-shot{position:relative;grid-column:span 3;overflow:hidden;border-radius:22px;background:var(--well);aspect-ratio:1}
.ov-shot img{width:100%;height:100%;object-fit:cover;transition:transform 1.1s var(--go)}
.ov-shot:active img{transform:scale(1.06)}
.ov-shot-wide{grid-column:1/-1;aspect-ratio:4/3}.ov-shot-third{grid-column:span 2;aspect-ratio:3/4}
.ov-shots>:first-child{border-top-left-radius:22px}.ov-shots>:last-child{border-bottom-right-radius:29px}.ov-shot-left{border-bottom-left-radius:29px}

.ov-dress{display:flex;align-items:center;gap:16px}
.ov-dress>div:first-child{flex:1;min-width:0}
.ov-dress p{margin-top:4px;font-size:14.5px}
.ov-drops{display:flex;padding-left:10px}
.ov-drop{width:42px;height:42px;margin-left:-12px;border-radius:50%;box-shadow:inset 0 2px 2px rgba(255,255,255,.7),inset 0 -8px 10px -6px rgba(255,255,255,.55),0 0 0 1px rgba(120,80,50,.22),0 8px 12px -6px rgba(40,10,4,.45)}
.ov-nearby{display:flex;flex-direction:column;gap:14px}
.ov-tags{display:flex;flex-wrap:wrap;gap:8px}
.ov-tag{display:flex;align-items:center;gap:7px;min-height:44px;max-width:100%;padding:8px 16px 8px 13px;border-radius:22px;font-size:14px;font-weight:600;line-height:1.3;color:var(--ink);background:var(--field);box-shadow:inset 0 1px 0 var(--gloss),0 6px 14px -8px rgba(30,8,8,.5)}
.ov-film,.ov-float{--focus:var(--glass-ink);outline-offset:-6px}
.ov-film{padding:14px 20px 14px 14px;display:flex;align-items:center;gap:15px}
.ov-film .ov-h{color:var(--glass-ink)}.ov-film p{margin-top:3px;font-size:14px;line-height:1.45;color:var(--glass-body)}
.ov-play{flex:none;width:66px;height:66px;border-radius:50%;display:grid;place-items:center}
.ov-play svg{margin-left:3px}

.ov-rsvp{padding:26px 14px 14px}
.ov-form,.ov-thanks{display:flex;flex-direction:column;gap:10px}
.ov-rsvp .ov-h{margin-bottom:16px}
.ov-field{display:flex;flex-direction:column;gap:2px;padding:11px 16px;border-radius:22px;background:var(--field);box-shadow:inset 0 2px 5px rgba(60,25,15,.15)}
.ov-field:focus-within{outline:2px solid var(--ink);outline-offset:1px}
.ov-field input,.ov-field textarea{width:100%;border:0;background:none;padding:0;outline:none;font-size:16px;line-height:1.45;color:var(--ink);resize:none}
.ov-field input{min-height:26px;text-overflow:ellipsis}.ov-field ::placeholder{color:var(--hint);opacity:1}
.ov-label small{font-size:12.5px;font-weight:500;color:var(--body)}
.ov-switch{position:relative;display:grid;grid-template-columns:1fr 1fr;margin:0;padding:4px;border:0;border-radius:26px;background:var(--well);box-shadow:inset 0 2px 5px rgba(60,25,15,.18)}
.ov-switch input{position:absolute;opacity:0;width:1px;height:1px}
.ov-switch label{position:relative;min-height:44px;display:grid;place-items:center;padding:4px 8px;font-size:14.5px;font-weight:600;line-height:1.25;text-align:center;color:var(--ink);transition:color .3s;cursor:pointer}
.ov-thumb{position:absolute;left:4px;top:4px;bottom:4px;width:calc(50% - 4px);transition:transform .7s var(--sp)}
.ov-thumb::after{content:"";position:absolute;inset:0;border-radius:22px;background:linear-gradient(175deg,var(--fill-hi),var(--fill) 60%);box-shadow:inset 0 1px 1px rgba(255,255,255,.55),inset 0 -9px 12px -9px rgba(255,255,255,.55),0 8px 16px -8px rgba(30,8,8,.6)}
#ov-no:checked~.ov-thumb{transform:translateX(100%)}
#ov-yes:checked~label[for=ov-yes],#ov-no:checked~label[for=ov-no]{color:var(--on-fill)}
.ov-switch input:focus-visible~.ov-thumb::after{outline:2.5px solid var(--ink);outline-offset:3px}
@keyframes ov-squash-a{28%{transform:scale(1.14,.86)}58%{transform:scale(.97,1.05)}}
@keyframes ov-squash-b{28%{transform:scale(1.14,.86)}58%{transform:scale(.97,1.05)}}
.is-used #ov-yes:checked~.ov-thumb::after{animation:ov-squash-a .7s ease-out}.is-used #ov-no:checked~.ov-thumb::after{animation:ov-squash-b .7s ease-out}
.ov-guests{display:grid;margin-bottom:-12px;grid-template-rows:1fr;transition:grid-template-rows .6s var(--ss),opacity .3s,margin .6s var(--ss)}
.ov-guests>div{min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 0 12px 16px}
.ov-guests.is-shut{grid-template-rows:0fr;opacity:0;margin-bottom:-22px;visibility:hidden}
.ov-step{display:flex;align-items:center;gap:4px;padding:3px}
.ov-step output{min-width:30px;text-align:center;font-size:17px;font-weight:700;color:var(--ink);font-variant-numeric:tabular-nums}
.ov-step [aria-disabled=true]{cursor:default}.ov-step [aria-disabled=true] svg{opacity:.4}
.ov-error{padding:0 16px;font-size:14px;font-weight:600;line-height:1.45;color:var(--error)}.ov-error:empty{margin-top:-10px}
.ov-form .ov-btn{min-height:56px;border-radius:28px;font-size:16px;font-weight:700}
.ov-thanks{align-items:center;padding:6px 8px 8px;text-align:center}
.ov-tick{width:62px;height:62px;border-radius:50%;display:grid;place-items:center}
.ov-note{width:100%;padding:13px 16px;border-radius:24px;text-align:left;background:var(--field)}
.ov-note b{display:block;font-size:14.5px;color:var(--ink)}.ov-note p{font-size:14px;line-height:1.5}
.ov-link{min-height:44px;padding:0 16px;border-radius:22px;font-size:14px;font-weight:600;color:var(--ink);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}

.ov-contact{display:flex;flex-direction:column;gap:14px;text-align:center}
.ov-tag-line{display:flex;flex-direction:column;align-items:center;gap:4px;padding:22px 20px;text-align:center}
.ov-hash{min-height:44px;max-width:100%;font-family:var(--heading);font-weight:600;font-size:min(calc(23px*var(--hs)),calc(var(--hash)*(min(100vw,480px) - 66px)/318/var(--tz,1)));line-height:1.3;color:var(--ink)}

.ov-end{position:relative;margin-top:6px;padding:96px 24px calc(30px + var(--sab));display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center;color:var(--glass-ink);isolation:isolate;--focus:var(--glass-ink)}
.ov-end::before{content:"";position:absolute;z-index:-1;left:50%;width:100vw;margin-left:-50vw;top:0;bottom:0;background:linear-gradient(180deg,var(--deep-0),var(--deep) 92px)}
.ov-end .ov-orn{color:var(--glass-ink)}
.ov-end-names{font-family:var(--display);font-weight:600;font-size:calc(var(--end)*var(--u)/var(--tz,1));line-height:1.35;max-width:100%}
.ov-end-names span{display:block;text-wrap:balance}.ov-end-names i{display:block;font-style:normal;font-size:.7em}
.ov-end .ov-link{display:flex;align-items:center;gap:8px;color:var(--glass-ink);text-decoration:none}
.ov-sign{font-size:13px;font-weight:600;color:var(--glass-body)}

.ov-float{position:fixed;z-index:20;left:50%;bottom:calc(16px + var(--sab));min-height:50px;padding:0 26px;border-radius:25px;display:flex;align-items:center;font-size:15px;font-weight:700;background:var(--glass-float);-webkit-backdrop-filter:blur(18px) saturate(1.8) brightness(.55);backdrop-filter:blur(18px) saturate(1.8) brightness(.55);transform:translate(-50%,calc(90px + var(--sab)));visibility:hidden;transition:transform .8s var(--ss),visibility 0s .8s}
.ov-float.is-on{transform:translate(-50%,0);visibility:visible;transition:transform .8s var(--ss),visibility 0s}
.ov-veil{position:fixed;z-index:19;left:0;right:0;bottom:0;height:calc(120px + var(--sab));background:linear-gradient(transparent,var(--aside) 60%,var(--deep));opacity:0;pointer-events:none;transition:opacity .6s}
.is-on+.ov-veil{opacity:.85}
.ov-ambient{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:10;transition:opacity 1.2s}
.is-away .ov-ambient{opacity:.5}

.ov-viewer{width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:rgba(10,3,5,.985);color:#FFF6EA;overflow:hidden}
.ov-viewer::backdrop{background:transparent}
.ov-viewer[open]{animation:ov-fade .35s ease-out}
.ov-track{height:100%;display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain}
.ov-track::-webkit-scrollbar{display:none}
.ov-track div{flex:0 0 100%;height:100%;scroll-snap-align:center;scroll-snap-stop:always;display:grid;place-items:center;padding:calc(64px + var(--sat)) 12px calc(84px + var(--sab))}
.ov-track img{max-width:100%;max-height:100%;min-height:0;border-radius:20px;object-fit:contain}
.ov-viewer button{position:absolute;width:48px;height:48px;border-radius:24px;display:grid;place-items:center;background:rgba(255,255,255,.14);box-shadow:inset 0 1px 1px rgba(255,255,255,.4)}
.ov-viewer{--focus:#FFE2A8}
.ov-viewer [aria-disabled=true]{cursor:default}.ov-viewer [aria-disabled=true] svg{opacity:.35}
.ov-viewer-x{right:14px;top:calc(12px + var(--sat))}.ov-viewer-p{left:calc(50% - 56px);bottom:calc(20px + var(--sab))}.ov-viewer-n{left:calc(50% + 8px);bottom:calc(20px + var(--sab))}
@media (max-height:480px){.ov-track div{padding:12px 84px}.ov-viewer-p,.ov-viewer-n{bottom:calc(50% - 24px)}.ov-viewer-p{left:calc(18px + env(safe-area-inset-left,0px))}.ov-viewer-n{left:auto;right:calc(18px + env(safe-area-inset-right,0px))}.ov-viewer-x{right:calc(18px + env(safe-area-inset-right,0px))}}
@keyframes ov-fade{from{opacity:0}}

.ov-reveal{position:fixed;inset:0;z-index:30;overflow:hidden;touch-action:pinch-zoom}
.ov-reveal.is-open{pointer-events:none}
.ov-reveal.is-done,.ov-reveal.is-instant{display:none}
@keyframes ov-bail{to{opacity:0;visibility:hidden}}
html:not(.is-js) .ov-reveal{animation:ov-bail .6s 7s forwards}

.is-js .ov-stage{transition:transform 1.9s var(--go)}
.is-js.is-closed .ov-stage{transform:scale(1.14);transition:none}
.is-js .ov-name>*,.is-js .ov-headline{transition:opacity 1s ease-out calc(.55s + var(--n,0)*.13s),transform 1.2s var(--go) calc(.55s + var(--n,0)*.13s)}
.is-js.is-closed .ov-name>*,.is-js.is-closed .ov-headline{opacity:0;transform:translateY(16px);transition:none}
.ov-name>:nth-child(2){--n:1}.ov-name>:nth-child(3){--n:2}.ov-name>:nth-child(n+4){--n:3}.ov-headline{--n:4}
.is-js .ov-rise{transition:opacity .9s ease-out,transform 1.1s var(--ss)}
.is-js .ov-rise:not(.is-in){opacity:0;transform:translateY(30px) scale(.975)}
.is-js.is-closed .ov-intro{opacity:0;transform:translateY(90px)}
.is-js .ov-intro{transition:opacity .9s ease-out .5s,transform 1.5s var(--go) .45s}
.is-js.is-closed .ov-intro{transition:none}

.is-large .ov-date{grid-template-columns:1fr;gap:4px}.is-large .ov-date-side{padding:0;border:0}
.is-large .ov-count{grid-template-columns:1fr 1fr}.is-large .ov-disc{aspect-ratio:auto;max-width:none;padding:16px 8px;border-radius:34px}
.is-large .ov-events li{grid-template-columns:auto 1fr}.is-large .ov-event{grid-area:1/2/3}.is-large .ov-events .ov-round{align-self:start;justify-self:center;margin-top:10px}.is-large .ov-events li+li::before{display:none}
.is-large .ov-dress{flex-direction:column;align-items:flex-start}.is-large .ov-guests>div{flex-wrap:wrap;padding-left:4px}.is-large .ov-foil-btn{padding:24px}.is-large .ov-btn{padding:10px 8px}
.is-large .ov-h{font-size:min(calc(25px*var(--hs)*min(1,1.6/var(--tz,1))),calc(11vw/var(--tz,1)))}.is-large .ov-event,.is-large .ov-switch{-webkit-hyphens:auto;hyphens:auto}.is-large .ov-switch label{padding:4px 2px}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition-duration:.01ms!important;transition-delay:0s!important}html:not(.is-js) .ov-reveal{animation:ov-bail 1ms 7s forwards!important}}
@media (prefers-contrast:more),(prefers-reduced-transparency:reduce){.ov-card,.ov-disc{background:var(--card-solid)}.ov-glass,.ov-float{background:var(--deep)}}
@media (forced-colors:active){.ov-card,.ov-glass,.ov-btn,.ov-field,.ov-round,.ov-tag{border:1px solid}.ov-thumb::after{border:3px solid Highlight}}
@media print{.ov-reveal,.ov-float,.ov-veil,.ov-ambient,.ov-rsvp,.ov-foil,.ov-foil-btn{display:none!important}.ov-rise{opacity:1!important;transform:none!important}}
`;

/** Without scripts the page is complete and the entrance is skipped. */
export const NO_SCRIPT_CSS = '.ov-reveal,.ov-foil,.ov-foil-btn,.ov-count,.ov-rsvp,.ov-float,.ov-veil,.ov-replay{display:none!important}.ov-scratch-date{transform:none!important}';

/** The hero alone, at exactly 390 x 560. */
export const POSTER_CSS = 'html,body{overflow:hidden;background:none}.ov-page{width:390px}.ov-hero{margin:0;height:560px;-webkit-mask:none!important;mask:none!important}.ov-stage img{animation:none!important}.ov-lag{animation:none!important}';
