// The product's own pages for when there is no invitation to show. No links and nothing to buy: the app can open these too.

import { html, makeNonce, secondsToReset, whenBack } from './http.js';

// A screen is made anew for every answer: one of them says when to come back.
const SCREENS = {
  missing: () => ({ status: 404, title: 'This invitation is not here', text: 'Please check the address, or ask the person who sent it to share the link again.' }),
  down: () => ({ status: 410, title: 'This invitation has been taken down', text: 'The hosts have put it away for now. Please ask them if you need the details.' }),
  busy: () => ({ status: 503, title: 'One moment, please', text: 'The invitation could not be opened just now. Please try again in a minute.', headers: { 'retry-after': '30' } }),
  full: () => ({
    status: 503, title: 'A very busy day', headers: { 'retry-after': String(secondsToReset()) },
    text: `So many invitations were opened today that this one has to rest for a while. Please try again ${whenBack()}, or ask the hosts for the details.`,
  }),
  nowhere: () => ({ status: 404, title: 'There is nothing here', text: 'Please check the address and try again.' }),
};

const CSS = `
@font-face{font-family:'OV Classic';font-weight:600;font-display:swap;src:url(/_a/fonts/playfair-600-latin.woff2) format('woff2')}
@font-face{font-family:'OV Sans';font-weight:400;font-display:swap;src:url(/_a/fonts/jakarta-400-latin.woff2) format('woff2')}
*{box-sizing:border-box;margin:0}
html{background:#2A0712;color-scheme:dark}
body{min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:24px;text-align:center;color:#FFF6EA;font:400 16px/1.6 'OV Sans',system-ui,sans-serif;
background:radial-gradient(90% 60% at 18% 0%,rgba(198,106,80,.5),transparent 70%),radial-gradient(80% 60% at 100% 100%,rgba(198,146,46,.34),transparent 70%),linear-gradient(165deg,#5C1124,#2A0712 62%,#18030A)}
main{position:relative;width:100%;max-width:400px;padding:44px 28px 36px;border-radius:34px;
background:linear-gradient(160deg,rgba(255,255,255,.16),rgba(60,14,28,.42));-webkit-backdrop-filter:blur(18px) saturate(1.6);backdrop-filter:blur(18px) saturate(1.6);
box-shadow:inset 0 1px 1px rgba(255,255,255,.55),inset 0 -12px 20px -14px rgba(255,214,170,.5),0 26px 50px -22px rgba(12,2,6,.8)}
svg{display:block;margin:0 auto 20px}
h1{font:600 26px/1.25 'OV Classic',Georgia,serif;text-wrap:balance}
p{margin-top:12px;color:#F3DDCB;text-wrap:pretty}
footer{margin-top:26px;font-size:13px;letter-spacing:.08em;color:#E6C48A}`;

const LAMP = '<svg aria-hidden="true" width="64" height="64" viewBox="0 0 64 64" fill="none" stroke="#F0CF8E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M32 8c6 7 7 11 7 15a7 7 0 0 1-14 0c0-4 1-8 7-15z" fill="#F0CF8E" fill-opacity=".25"/><path d="M8 34h48c-2 12-12 19-24 19S10 46 8 34z"/><path d="M22 57h20M15 41c5 3 11 4 17 4s12-1 17-4"/></svg>';

/** kind: one of the names above. */
export function screen(kind) {
  const { status, title, text, headers } = SCREENS[kind]();
  const nonce = makeNonce();
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${title}</title><meta name="robots" content="noindex"><link rel="icon" href="data:,"><style nonce="${nonce}">${CSS}</style></head><body><main>${LAMP}<h1>${title}</h1><p>${text}</p><footer>OvidSi</footer></main></body></html>`;
  return html(body, { status, nonce, headers });
}
