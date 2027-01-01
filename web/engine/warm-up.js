// The first page a server draws costs several times as much as the next one: every function has to be read and compiled.
// warmUp() gets that over with while the server starts, where it does not count against the 10 ms of a guest.

import { CATALOG } from './catalog.js';
import { compileLayout } from './layout/compile.js';
import { renderPage } from './page/render.js';
import { sampleDetails } from './sample.js';
import { REVEALS } from './vocabulary.js';

const NOW = Date.UTC(2027, 0, 1);
const EVERYTHING = {
  family1: 'Asha and Ravi', family2: 'Kavita and Arun', headline: '', story: 'One.\n\nTwo.', dressCode: 'Ivory and gold', nearby: 'Lake, Fort', film: 'https://youtu.be/abcdefghijk',
  hashtag: '#AshaRavi', contactName: 'Asha', contactPhone: '+919800000000', photos: ['a', 'b'], cover: 'c', tz: 'Asia/Dubai',
};

/** A small layout that uses a little of everything. */
export const WARM_LAYOUT = {
  specVersion: 1, kind: 'custom', id: 'warm_up', name: 'Warm up', subtitle: 'Never shown to anybody', occasions: ['party'], hosts: 'single', style: 'glam', tier: 'free', order: 0,
  palette: { ink: '#3A1136', accent: '#B83217', surface: '#FFEBD6', wash: '#F08A5D', deep: '#2B0B2B', onDeep: '#FFE9CF' },
  fonts: { display: 'rozha', heading: 'rozha', upper: false }, art: { layers: [] }, nameBox: { x: 50, y: 46, w: 86, h: 30 }, card: 'ivory', reveal: 'curtain', ambient: 'none',
  extraFields: [{ key: 'request', type: 'text', label: { en: 'A request', hi: 'एक अनुरोध' } }],
  layout: {
    html: `<!-- - --><section class="top" rise><ov-names></ov-names><p title="{{names}}">{{headline}} &middot; {{date.long}}</p>
<svg viewBox="0 0 9 9" aria-hidden="true"><defs><path id="a" d="M0 0h9"/></defs><g fill="none" stroke="#C93A1E"><use href="#a"/></g></svg></section>
{{#if events}}<ol>{{#each events}}<li><b>{{time}}</b> {{title}}{{#if venue}}, {{venue}}{{/if}} <ov-map-button></ov-map-button></li>{{/each}}</ol>{{else}}<br>{{/if}}
<p>{{extra.request}}</p><ov-calendar-button></ov-calendar-button><ov-photo></ov-photo><ov-rest></ov-rest>`,
    css: `/* - */ :root { --gap: 12px; color: var(--color-ink); }
.top, ol > li:nth-child(2n) { margin: calc(var(--gap) * 2) auto; background: linear-gradient(#fff, rgb(0 0 0 / .2)); quotes: "x"; & b { color: #C93A1E; } animation: in 1s ease both; }
@keyframes in { from { opacity: 0; } 50% { opacity: .5; } }
@media (min-width: 600px) { .top { padding: 1em; } }`,
  },
};

// Reading a layout is the slowest step of all, and becomes faster with practice.
const ROUNDS = 10;
const practice = { html: WARM_LAYOUT.layout.html.repeat(4), css: WARM_LAYOUT.layout.css.repeat(10) };

/** Draws one page of each entrance and one layout, in both languages. For servers only, once. */
export function warmUp() {
  for (let i = 0; i < ROUNDS; i += 1) compileLayout(practice);
  const samples = [...REVEALS.map(({ id }) => CATALOG.find((spec) => spec.reveal === id)).filter(Boolean), WARM_LAYOUT];
  samples.forEach((spec, i) => renderPage({
    template: spec, details: { ...sampleDetails(spec.occasions[0], spec, NOW), ...EVERYTHING, language: i % 2 ? 'en' : 'hi', extra: { request: 'Dance' } },
    slug: 'warm-up', assetBase: '/_a', nonce: 'only-while-starting', photoUrl: (id) => id, rsvpUrl: 'rsvp', canonicalUrl: 'https://ovidsi.com/', now: NOW,
  }));
}
