// The first page a server draws costs several times as much as the next one: every function has to be read and compiled.
// warmUp() gets that over with while the server starts, where it does not count against the 10 ms of a guest.

import { CATALOG } from './catalog.js';
import { compileLayout } from './layout/compile.js';
import { renderPage } from './page/render.js';
import { sampleDetails } from './sample.js';
import { REVEALS } from './vocabulary.js';

const NOW = Date.UTC(2027, 0, 1);
const EVERYTHING = { headline: '', film: 'https://youtu.be/abcdefghijk', contactPhone: '+919800000000', photos: ['a', 'b'], cover: 'c' };
// Hindi letters and English letters go different ways through the engine: patterns are compiled for each, and only Hindi
// needs the letter splitter. So every text is written once in each, and one of the two pages is abroad.
const WORDS = {
  en: {
    family1: 'Asha and Ravi', family2: 'Kavita and Arun', blessing: 'With blessings', welcome: 'Please join us.', story: 'One.\n\nTwo.', venueName: 'Lake Garden',
    venueQuery: 'Lake Garden, Jaipur', dressCode: 'Ivory and gold', nearby: 'Lake, Fort', hashtag: '#AshaRavi', contactName: 'Asha', tz: 'Asia/Dubai', extra: { request: 'Dance' },
  },
  hi: {
    name1: 'अनन्या', name2: 'रोहन', family1: 'श्री राजेश शर्मा', family2: 'श्री विक्रम मेहरा', blessing: 'बड़ों के आशीर्वाद से', welcome: 'आप सादर आमंत्रित हैं।', story: 'पहले।\n\nफिर।',
    venueName: 'सूर्या गार्डन', venueQuery: 'सूर्या गार्डन, जयपुर', dressCode: 'केसरिया और सुनहरा', nearby: 'हवा महल, आमेर', hashtag: '#अनन्यारोहन', contactName: 'कविता',
    extra: { request: 'नाचिए' }, events: [{ title: 'शुभ विवाह', time: '17:30', venue: 'मुख्य लॉन', dress: 'लाल' }],
  },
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

// Reading a layout is the slowest step of all, and becomes faster with practice. A layout with words in Hindi is read by
// other compiled code than one without.
const ROUNDS = 10;
const plain = { html: WARM_LAYOUT.layout.html.repeat(4), css: WARM_LAYOUT.layout.css.repeat(10) };
const practice = [plain, { html: `${plain.html}<p>शुभ</p>`, css: `${plain.css}/* शुभ */` }];

/** Draws one page of each entrance and one layout, in both languages. For servers only, once. */
export function warmUp() {
  for (let i = 0; i < ROUNDS; i += 1) compileLayout(practice[i % 2]);
  const samples = [...REVEALS.map(({ id }) => CATALOG.find((spec) => spec.reveal === id)).filter(Boolean), WARM_LAYOUT];
  samples.forEach((spec, i) => {
    const language = i % 2 ? 'en' : 'hi';
    renderPage({
      template: spec, details: { ...sampleDetails(spec.occasions[0], spec, NOW), ...EVERYTHING, ...WORDS[language], language },
      slug: 'warm-up', assetBase: '/_a', nonce: 'only-while-starting', photoUrl: (id) => id, rsvpUrl: 'rsvp', canonicalUrl: 'https://ovidsi.com/', now: NOW,
    });
  });
}
