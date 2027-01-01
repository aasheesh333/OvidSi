// Custom layouts: what is cleaned away, what stays, and that no detail of a host gets lost. Attacks are in hostile-layout.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileLayout, COMPONENTS, CONDITIONS, drawLayout, LISTS, renderLayout, sceneRest, SLOTS, VARIABLES, WORDS } from '../engine/layout/index.js';
import { normalizeDetails, normalizeTemplate } from '../engine/index.js';
import { hostsOf } from '../engine/details.js';
import { strings } from '../engine/i18n.js';
import { occasionCopy } from '../engine/occasions.js';
import { REGISTRY } from '../engine/schema/registry.js';

const messages = (layout) => compileLayout(layout).problems.map(({ line, message }) => `${line}: ${message}`);
const cssOf = (css) => { const { css: clean, problems } = compileLayout({ html: '<p>x</p>', css }); assert.deepEqual(problems, [], css); return clean; };
const data = (more) => ({ values: {}, lists: {}, is: {}, filled: {}, hides: [], ...more });
const fakes = { 'ov-rest': (missing) => `<i>${Object.keys(missing).join()}</i>`, 'ov-photo': ({ number }, entry) => `<img alt="${number ?? entry?.number ?? 'cover'}">`, 'ov-events': () => '<ol></ol>' };
const draw = (html, more, extraFields) => renderLayout(compileLayout({ html, extraFields }), data(more), fakes);

/** What renderPage() hands to its sections, made with the real pieces of the engine. */
function context(details, { layout, extraFields, hides } = {}) {
  const spec = { ...normalizeTemplate({
    id: 'x', name: 'X', occasions: ['wedding'], hosts: 'couple', style: 'floral', art: { layers: [{ src: 'x/a.webp', depth: 0.1 }] },
    palette: { ink: '#201020', accent: '#A04020', surface: '#FFF8F0', wash: '#E0A080', deep: '#201020', onDeep: '#FFF0E0' }, nameBox: { x: 50, y: 40, w: 70, h: 30 },
  }), layout, extraFields, hides };
  const d = { ...normalizeDetails(details), extra: details.extra ?? {} };
  const [s, copy, hosts] = [strings(d.language), occasionCopy(d.occasion, d.language), hostsOf(d)];
  const names = hosts.map((host) => host.name);
  return {
    d, s, copy, spec, lang: d.language, mode: 'live', hosts, names, plainNames: names.join(' and '), headline: d.headline || 'are getting married', poster: false, over: false,
    now: Date.parse('2027-01-01'), assetBase: '/assets', canonicalUrl: '', rsvpUrl: '/rsvp', photo: (id) => `/p/${id}`, assetUrl: (id) => `/db/${id}`,
  };
}
const FULL = {
  occasion: 'wedding', hosts: 'couple', language: 'en', name1: 'Ananya', name2: 'Rohan', family1: 'Sunita Rao', family2: 'Vikram Mehra', headline: 'say yes', blessing: 'With love', welcome: 'Do come', story: 'Tea first',
  date: '2027-12-04', time: '18:30', tz: 'Asia/Kolkata', venueName: 'Lake Hall', venueQuery: 'Udaipur', dressCode: 'Ivory', nearby: 'Fort, Bazaar', film: 'https://youtu.be/abcdefghijk', contactName: 'Kavita', contactPhone: '+919800000000', hashtag: '#Two',
  photos: ['p1', 'p2'], cover: 'p3', events: [{ title: 'Haldi', date: '2027-12-03', time: '10:00', venue: 'Court', dress: 'Yellow', query: 'Court Udaipur' }],
  modules: { countdown: true, scratch: true, rsvp: true, gallery: true, story: true, nearby: true },
};

test('everything a layout can use is described in one line', () => {
  for (const list of [SLOTS, CONDITIONS, WORDS, VARIABLES]) for (const entry of list) assert.ok(entry.about?.length > 3 && !entry.about.includes('\n'), JSON.stringify(entry));
  for (const entry of [...LISTS, ...COMPONENTS]) assert.ok((entry.about ?? '').length > 3, JSON.stringify(entry));
});

test('slots, conditions, lists and components compile, and the layout says what it uses', () => {
  const { problems, uses } = compileLayout({
    html: '<h1>{{names}}</h1>{{#if story}}<p>{{story}}</p>{{else}}<p>{{extra.song}}</p>{{/if}}{{#each events}}<b>{{title}}</b>{{/each}}<ov-photo number="2"></ov-photo>',
    extraFields: [{ key: 'song', type: 'text', label: { en: 'Song', hi: 'गीत' } }],
  });
  assert.deepEqual(problems, []);
  for (const slot of ['names', 'story', 'extra.song', 'events.title']) assert.ok(uses.slots.includes(slot), `${slot} in ${uses.slots}`);
  assert.deepEqual(uses.components, ['ov-photo']);
  for (const field of ['name1', 'story', 'events', 'extra.song']) assert.ok(uses.fields.includes(field), `${field} in ${uses.fields}`);
});

test('mistakes are named with their line', () => {
  for (const [html, line] of [['<p>\n{{storry}}</p>', 2], ['\n\n<marquee>x</marquee>', 3], ['<p>{{#if story}}x</p>', 1], ['<ov-nothing></ov-nothing>', 1], ['{{extra.unknown}}', 1], ['<p onclick="x">a</p>', 1], ['<p style="color:red">a</p>', 1]]) {
    const found = messages({ html });
    assert.ok(found.length && found[0].startsWith(`${line}: `), `${html} -> ${found}`);
    for (const message of found) assert.ok(!/[!—]/.test(message.replace(/<!--/g, '')), message);
  }
});

test('every slot is escaped for the place it stands in', () => {
  const evil = '"><script>x</script>&\nnext';
  const { html } = draw('<p title="{{story}}">{{story}}</p>', { values: { story: evil } });
  assert.ok(!html.includes('<script'));
  assert.match(html, /^<p title="&quot;&gt;&lt;script&gt;x&lt;\/script&gt;&amp; next">/);
  assert.match(html, /&amp;<br ?\/?>\s*next<\/p>$/);
  assert.equal(draw('<p>{{story}}</p>', { values: { story: '{{names}}', names: 'no' } }).html, '<p>{{names}}</p>', 'what a host types is never read as a slot');
});

test('if, else and each, with the entry of a list first', () => {
  const html = '{{#if story}}A{{else}}B{{/if}}{{#each events}}<p>{{number}}{{#if venue}}{{venue}}{{else}}-{{/if}}{{names}}</p>{{/each}}';
  const more = { values: { names: 'N' }, lists: { events: [{ number: '1', venue: 'Hall' }, { number: '2', venue: '' }] } };
  assert.equal(draw(html, more).html, 'B<p>1HallN</p><p>2-N</p>');
  assert.match(draw(html, { ...more, values: { story: 's' } }).html, /^A/);
  assert.equal(draw('{{#each photos}}<ov-photo></ov-photo>{{/each}}', { lists: { photos: [{ number: '1' }, { number: '2' }] } }).html.match(/alt="(\d)"/g).join(), 'alt="1",alt="2"');
});

test('what the layout leaves out stands in ov-rest, where the author put it or at the end', () => {
  const filled = { story: ['story'], hashtag: ['hashtag'], events: ['events.title', 'events.time'] };
  const values = { story: 's', hashtag: '#x' };
  assert.equal(draw('<p>{{story}}</p>', { filled, values }).html, '<p>s</p><ov-rest><i>hashtag,events</i></ov-rest>');
  assert.equal(draw('<ov-rest></ov-rest><p>{{story}}</p>', { filled, values }).html, '<ov-rest><i>hashtag,events</i></ov-rest><p>s</p>');
  assert.deepEqual(draw('<ov-events></ov-events>{{story}}{{hashtag}}', { filled, values }).rest, {});
  assert.deepEqual(draw('<p title="{{story}}">{{hashtag}}</p>', { filled: { story: ['story'] }, values }).rest, { story: ['story'] }, 'an attribute is not seen');
  assert.deepEqual(draw('{{#if hashtag}}x{{else}}{{story}}{{/if}}', { filled: { story: ['story'] }, values }).rest, { story: ['story'] }, 'nor is a branch that was not taken');
  assert.deepEqual(draw('x', { filled: { story: ['story'] }, values, hides: ['story'] }).rest, {});
});

test('with the real sections, an empty layout still shows every detail', () => {
  const extraFields = [{ key: 'song', type: 'text', label: { en: 'Our song', hi: 'हमारा गीत' } }];
  const c = context({ ...FULL, extra: { song: 'Kesariya' } }, { layout: { html: '<p>Hello</p>', css: '' }, extraFields });
  const { html, problems } = drawLayout(c);
  assert.deepEqual(problems, []);
  for (const word of ['Ananya', 'Rohan', 'Sunita Rao', 'Vikram Mehra', 'With love', 'Do come', 'Tea first', 'Lake Hall', 'Udaipur', 'Ivory', 'Fort', 'Bazaar', 'youtu.be', 'Kavita', '9800000000', '#Two', '/p/p1', '/p/p2', '/p/p3', 'Haldi', 'Court', 'Yellow', 'Kesariya', 'id="ov-form"', 'id="ov-count"', 'id="ov-scratch"']) {
    assert.ok(html.includes(word), `${word} is lost`);
  }
});

test('each ready component draws, and none of them repeats in ov-rest', () => {
  const tags = COMPONENTS.map(({ tag }) => tag).filter((tag) => tag !== 'ov-rest');
  const layout = { html: `${tags.map((tag) => `<${tag}${tag === 'ov-art' ? ' layer="1"' : ''}></${tag}>`).join('')}{{#each photos}}<ov-photo></ov-photo>{{/each}}`, css: '' };
  const drawn = drawLayout(context(FULL, { layout }));
  assert.deepEqual(drawn.problems, []);
  for (const tag of tags) assert.ok(drawn.html.includes(`<${tag}`), tag);
  for (const id of ['ov-form', 'ov-count', 'ov-scratch', 'ov-title']) assert.equal(drawn.html.split(`id="${id}"`).length, 2, `${id} once`);
  for (const field of ['name1', 'photos', 'cover', 'events', 'film', 'contactPhone', 'showRsvp', 'showCountdown', 'showScratch']) assert.ok(!(field in drawn.rest), field);
});

test('with nothing filled in, components and ov-rest leave no empty box', () => {
  const layout = { html: '<ov-film></ov-film><ov-contact></ov-contact><ov-gallery></ov-gallery><ov-events></ov-events><ov-rest></ov-rest>', css: '' };
  const { html } = drawLayout(context({ occasion: 'wedding', hosts: 'couple', name1: 'Ananya', name2: 'Rohan', date: '2027-12-04', modules: { countdown: false, scratch: false, rsvp: false } }, { layout }));
  for (const tag of ['ov-film', 'ov-contact', 'ov-gallery', 'ov-events']) assert.ok(!html.includes(`<${tag}`), tag);
});

test('the poster has the pictures and the place of the names, and no details', () => {
  const c = { ...context(FULL, { layout: { html: '<ov-art layer="1"></ov-art><ov-names></ov-names><p>{{story}}</p><ov-rest></ov-rest>', css: '' } }), poster: true };
  const { html, css } = drawLayout(c);
  assert.match(css, /ov-names\{visibility:hidden\}/);
  assert.match(html, /<ov-art/);
  assert.match(html, /<ov-names/);
  for (const word of ['Tea first', 'Lake Hall', 'ov-form']) assert.ok(!html.includes(word), word);
});

test('selectors stay inside, and names are the author\'s own', () => {
  const css = cssOf(':root{--hot:red;color:var(--hot);background:var(--color-deep)} .a > p, #b:hover{color:red} @keyframes ov-in{to{opacity:0}} .a{animation:ov-in 1s}');
  assert.ok(css.includes('--l-hot:red') && css.includes('var(--l-hot)') && css.includes('var(--color-deep)'), css);
  assert.match(css, /@keyframes l-ov-in/);
  assert.ok(css.includes('.l-a') && css.includes('#l-b:hover') && !/[^-]ov-in/.test(css.replaceAll('l-ov-in', '')), css);
  const { nodes } = compileLayout({ html: '<p class="a b" id="c"><a href="#c">x</a></p>' });
  assert.equal(nodes.join(''), '<p class="l-a l-b" id="l-c"><a href="#l-c">x</a></p>');
});

test('modern CSS is kept', () => {
  const wanted = [
    ['.a{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr));gap:1rem}', 'minmax(min(100%,12rem),1fr)'], ['.a{font-size:clamp(1rem,4vw + 1px,3rem)}', 'clamp('],
    ['@media (width <= 400px){.a{color:red}}', '<='], ['@media (prefers-reduced-motion:reduce){.a{animation:none}}', 'prefers-reduced-motion'], ['.a{container-type:inline-size}@container (min-width:20em){.b{color:red}}', '@container'],
    ['.a{&:hover{color:red}.b &{color:blue}}', ':hover'], ['@supports (display:grid){.a{display:grid}}', '@supports'], ['.a{color:color-mix(in oklab,red 20%,blue)}', 'color-mix('], ['.a{mask:radial-gradient(circle 9px at 0 0,transparent 97%,#000)}', 'mask'],
    ['.a:nth-child(2n+1)::before{content:"\\2014"}', '::before'], ['.a{aspect-ratio:4/5;object-fit:cover;backdrop-filter:blur(4px);text-wrap:balance}', 'aspect-ratio'], ['.a{width:calc(390*var(--unit))}', 'var(--unit)'], ['.a{background:conic-gradient(from 1turn,red,blue)}', 'conic-gradient('],
  ];
  for (const [css, part] of wanted) assert.ok(cssOf(css).replace(/\s*([,/:])\s*/g, '$1').includes(part), `${css} -> ${cssOf(css)}`);
});

test('what is refused in CSS is said', () => {
  for (const css of ['.a{position:fixed}', '.a{background:url(http://x.y/z)}', '@import "x";', '.a{colour:red}', '.ov-sign{color:red}', '.a{color:red', '.a{behavior:url(x)}', '@font-face{font-family:x}', '.a{color:red!important}']) {
    assert.ok(messages({ html: '<p>x</p>', css }).length, css);
  }
});

test('large and strange input takes little time', () => {
  const started = performance.now();
  for (const piece of ['<', '<p ', '{{', '{{#if story}}', '<!--', '&', '<p title="', '</p>']) compileLayout({ html: piece.repeat(Math.floor(60_000 / piece.length)) });
  for (const piece of ['{', '(', '/*', '"', '.a', 'a{', '\\', '@media ', ':is(', '.a{b:c(']) compileLayout({ html: '<p>x</p>', css: piece.repeat(Math.floor(60_000 / piece.length)) });
  assert.ok(performance.now() - started < 4000, `${Math.round(performance.now() - started)} ms`);
  assert.match(messages({ html: 'x'.repeat(70_000) })[0], /larger than/);
  assert.match(messages({ html: '<p>x</p>', css: ' '.repeat(200_000) })[0], /larger than/);
  for (const html of [undefined, null, 5, {}]) assert.ok(Array.isArray(compileLayout({ html, css: html }).problems));
});

// ---- no detail is ever lost ----

const drawn = (html, details, more) => drawLayout(context({ occasion: 'wedding', hosts: 'couple', name1: 'Ananya', name2: 'Rohan', date: '2027-12-04', ...details }, { layout: { html, css: '' }, ...more }));

test('each entry of a list counts by itself', () => {
  const events = ['Haldi', 'Sangeet', 'Pheras'].map((title, i) => ({ title, time: `1${i}:00`, venue: i === 1 ? '' : `Hall ${title}`, dress: '', query: '' }));
  const { html, rest } = drawn('{{#each events}}{{#if venue}}<p>{{title}} {{time}} {{venue}}</p>{{/if}}{{/each}}<ov-rest></ov-rest>', { events });
  assert.deepEqual(rest.events, ['events.title.2', 'events.time.2']);
  assert.ok(html.slice(html.indexOf('<ov-rest>')).includes('Sangeet') && html.split('Haldi').length === 3, 'only the missing one is drawn again');
  const more = drawn('{{#each photos}}{{#if name2}}{{/if}}{{/each}}<ov-photo number="2"></ov-photo>', { photos: ['p1', 'p2', 'p3'] });
  assert.deepEqual(more.rest.photos, ['photos.1', 'photos.3']);
  assert.ok(drawn('{{#each events}}{{title}}{{/each}}', { events }).rest.events.includes('events.venue.3'));
});

test('the thirteenth place nearby is shown as well', () => {
  const places = Array.from({ length: 40 }, (_, i) => `Pl${i}x`);
  for (const html of ['<p>x</p>', '{{#each places}}<i>{{place}}</i>{{/each}}', '{{nearby}}']) {
    const page = drawn(html, { nearby: places.join(',') }).html;
    for (const place of places) assert.ok(page.includes(place), `${place} with ${html}`);
  }
});

test('words that a drawing only keeps, and never draws, do not count as shown', () => {
  for (const html of ['<svg><defs><text>{{story}}</text></defs></svg>', '<svg><symbol><text>{{story}}</text></symbol></svg>', '<svg>{{story}}</svg>', '<svg><g>{{story}}</g></svg>', '<svg><clipPath id="a"><text>{{story}}</text></clipPath></svg>']) {
    assert.deepEqual(drawn(html, { story: 'Tea first' }).rest.story, ['story'], html);
  }
  assert.equal(drawn('<svg><text>{{story}}</text></svg>', { story: 'Tea first' }).rest.story, undefined);
});

test('an age is always shown: in our own wording, or under its own name', () => {
  const party = { occasion: 'party', hosts: 'single', name2: '', age: 50 };
  const withHeadline = (details, html) => { const c = context({ name1: 'Asha', date: '2027-12-04', ...details }, { layout: { html, css: '' } }); return drawLayout({ ...c, headline: details.headline || REGISTRY.headline(c.d.occasion, 'en', c.d.age) }); };
  assert.match(withHeadline(party, '{{headline}}').html, /<h2[^>]*>Age<\/h2><p>50<\/p>/, 'the words of a party never say an age');
  assert.match(withHeadline({ ...party, headline: 'and friends' }, '{{headline}}').html, /<p>50<\/p>/);
  assert.equal(withHeadline({ ...party, occasion: 'birthday' }, '{{headline}}').rest.age, undefined);
  assert.match(withHeadline({ ...party, occasion: 'birthday' }, '<p>x</p>').html, /is turning fifty/);
  assert.equal(withHeadline({ ...party, occasion: 'birthday', headline: 'half a century' }, '{{headline}}').rest.age, undefined, 'the line of the host takes its place');
});

test('names and the date cannot be hidden, and a broken list of hides hides nothing', () => {
  for (const hides of [['name1', 'name2', 'date', 'story'].map((field) => ({ field, why: 'x' })), [null, 'story', { field: 'story' }, 5]]) {
    const { html, rest } = drawn('<p>x</p>', { story: 'Tea first' }, { hides });
    assert.ok(html.includes('Ananya') && rest.date && !html.includes('Tea first'), JSON.stringify(hides));
  }
  for (const hides of ['story', { story: 1 }, 7]) assert.ok(drawn('<p>x</p>', { story: 'Tea first' }, { hides }).html.includes('Tea first'));
});

test('a page without a layout gets cards for what its sections do not draw', () => {
  const extraFields = [{ key: 'song', type: 'text', label: { en: 'Our song', hi: 'हमारा गीत' } }, { key: 'vegan', type: 'toggle', label: { en: 'Vegan food', hi: 'शुद्ध भोजन' } }];
  const details = { ...FULL, occasion: 'party', age: 40, contactPhone: '', nearby: Array.from({ length: 14 }, (_, i) => `Pl${i}x`).join(), extra: { song: '<b>Kesariya', vegan: true } };
  const html = sceneRest(context(details, { extraFields }));
  for (const word of ['<p>40</p>', 'Pl12x, Pl13x', 'Kavita', 'Our song', '&lt;b&gt;Kesariya', 'Vegan food']) assert.ok(html.includes(word), word);
  assert.ok(!html.includes('Pl11x'));
  assert.equal(sceneRest(context(FULL)), '');
  assert.ok(!sceneRest(context(details, { extraFields, hides: [{ field: 'age', why: 'x' }] })).includes('<p>40</p>'));
});

test('what stands inside a component, or where a browser would not leave it, is named', () => {
  const says = (html, message) => assert.match(messages({ html }).join('\n'), message, html);
  says('<ov-photo>\n<p>Caption</p></ov-photo>', /^1: What stands inside <ov-photo>/);
  assert.deepEqual(messages({ html: '<ov-photo>\n  <!-- x --></ov-photo>' }), []);
  says('<dl><dd><div><dd>x</dd></div></dd></dl>', /<dd> must stand directly inside <dl>/);
  says('<p><span><div>x</div></span></p>', /<p> cannot hold <div>/);
  says('<h2><ov-events></ov-events></h2>', /<h2> cannot hold <ov-events>/);
  says('<a href="#x"><ov-map-button></ov-map-button></a><p id="x">x</p>', /inside a link/);
  assert.deepEqual(messages({ html: '<dl><div><dt>a</dt><dd><p>b</p><ul><li><h3>c</h3></li></ul></dd></div></dl><p>x <ov-map-button></ov-map-button><svg><use href="#a"/><path id="a" d="M0 0"/></svg></p>' }), []);
});
