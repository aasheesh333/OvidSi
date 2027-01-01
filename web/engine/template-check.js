// Says plainly what is wrong with a template (contract sections 6 and 11.2 to 11.4). The tool, the admin panel, the Worker
// and the build all ask here. Takes any value, however large, and never throws.

import { AMBIENTS, CARDS, IDS, LAYER_ANIMS, TIERS } from './vocabulary.js';
import { FONTS } from './fonts.js';
import { cleanText, isKeyOf, quoted, textOf } from './text.js';
import { contrast, isHex } from './color.js';
import { isTime } from './dates.js';
import { compileLayout } from './layout/compile.js';
import { isBeforeBirth } from './schema/category.js';
import { validateExtraFields } from './schema/extra.js';
import { ALWAYS_SHOWN, fieldOf, FIELDS } from './schema/fields.js';
import { REGISTRY } from './schema/registry.js';
import { list } from './schema/shape.js';
import { hintsAtBoyOrGirl } from './schema/words.js';
import { isLayerSrc, MAX_EVENTS, MAX_LAYERS, normalizeTemplate, SPEC_VERSION } from './template.js';

const TEMPLATE_ID = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;
const COLOURS = ['ink', 'accent', 'surface', 'wash', 'deep', 'onDeep'];
const TEXTS = ['blessing', 'welcome', 'dressCode', 'nearby'];
const SHORTEST_REASON = 10;

const inRange = (n, min, max) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
const isText = (value, min, max) => typeof value === 'string' && value.trim().length >= min && [...value].length <= max;

/** Why a template cannot name a field in needs or hides: [what, fix], or null. */
function unusable(id, hosts) {
  const field = typeof id === 'string' ? fieldOf(id) : null;
  if (!field) return [`names ${quoted(id)}, which is no field.`, `Fields are: ${FIELDS.filter(({ type }) => type !== 'toggle').map((one) => one.id).join(', ')}.`];
  if (field.type === 'toggle') return [`names ${id}, which is a switch.`, 'The host turns it on or off. Take it out.'];
  if (field.hosts && field.hosts !== hosts) return [`names ${id}, which is only asked when there are two names.`, 'Take it out, or write "hosts": "couple".'];
  return null;
}

function aboutFields({ needs, hides, hosts, extraFields }, say) {
  for (const [name, value] of Object.entries({ needs, hides })) if (value !== undefined && !Array.isArray(value)) say(`${name} must be a list.`, `Write "${name}": [ ... ].`);
  const required = new Set(list(needs));
  for (const id of [...required].slice(0, FIELDS.length)) {
    const why = unusable(id, hosts);
    if (why) say(`needs ${why[0]}`, why[1]);
  }
  for (const entry of list(hides).slice(0, FIELDS.length)) {
    const id = entry?.field;
    const why = unusable(id, hosts);
    if (why) say(`hides ${why[0]}`, why[1]);
    else if (ALWAYS_SHOWN.has(id)) say(`${id} cannot be hidden.`, 'Show it on the page and take it out of hides.');
    else if (cleanText(entry.why, 200).length < SHORTEST_REASON) say(`hides leaves out ${id} without a reason.`, 'Say in "why" why a host who filled this in is better off without it. The app shows your reason.');
    if (required.has(id)) say(`${quoted(id)} is in needs and in hides at once.`, 'Nobody should have to fill in something that is not shown.');
  }
  for (const message of validateExtraFields(extraFields)) say(message);
}

function aboutCategories({ occasions, hosts }, registry, say) {
  if (!list(occasions).length) say('Choose at least one occasion.', 'Write the ids of categories, the one the design was made for first.');
  for (const id of list(occasions).slice(0, registry.categories.length)) {
    if (!registry.has(id)) { say(`Unknown category ${quoted(id)}.`, `Use: ${registry.categories.map((category) => category.id).join(', ').slice(0, 300)}.`); continue; }
    const shapes = registry.category(id).hosts;
    if (!shapes.includes(hosts) && ['couple', 'single'].includes(hosts)) say(`${id} is not for ${quoted(hosts)}.`, `Use "hosts": "${shapes[0]}" or take ${id} out of occasions.`);
  }
}

function aboutKind({ kind, layout, extraFields }, say) {
  if (kind !== undefined && !['scene', 'custom'].includes(kind)) say(`kind is ${quoted(kind)}.`, 'Use "scene" or "custom".');
  if (kind !== 'custom') {
    if (layout !== undefined) say('template.json has "layout", which only a custom template can have.', 'Take it out, or write "kind": "custom" and put layout.html and layout.css into the folder.');
    return;
  }
  const { html, css } = Object(layout);
  if (!textOf(html).trim()) { say('layout.html is missing or empty.', 'A custom template needs layout.html and layout.css. Use "kind": "scene" to let the engine draw the page.'); return; }
  for (const { where, line, message } of compileLayout({ html, css, extraFields }).problems) say(`${where}, line ${line}: ${message}`);
}

/** templateProblems(spec, registry?) -> [{ message, fix }]. fix may be ''. registry: with the categories of the database, when there are any. */
export function templateProblems(spec, registry = REGISTRY) {
  if (!spec || typeof spec !== 'object') return [{ message: 'The template is empty.', fix: '' }];
  const problems = [];
  const say = (message, fix = '') => { problems.push({ message, fix }); };
  const check = (ok, message, fix) => { if (!ok) say(message, fix); };
  const [palette, fonts, art, nameBox, defaults] = [spec.palette, spec.fonts, spec.art, spec.nameBox, spec.defaults].map(Object);

  check(spec.specVersion === undefined || spec.specVersion === SPEC_VERSION, `specVersion is ${quoted(spec.specVersion)}.`, `Write "specVersion": ${SPEC_VERSION}.`);
  check(typeof spec.id === 'string' && TEMPLATE_ID.test(spec.id) && spec.id.length <= 64, 'The id must be lowercase words joined by underscores, at most 64 characters.');
  check(isText(spec.name, 2, 64), 'The name must have 2 to 64 characters.');
  check(isText(spec.subtitle, 2, 120), 'The subtitle must have 2 to 120 characters.');
  check(['couple', 'single'].includes(spec.hosts), 'Hosts must be "couple" or "single".');
  aboutCategories(spec, registry, say);
  check(IDS.style.has(spec.style), `Unknown style ${quoted(spec.style)}.`, `Use: ${[...IDS.style].join(', ')}.`);
  check(TIERS.includes(spec.tier), 'The tier must be "free" or "pro".');
  check(inRange(spec.order, 0, 1e6), 'The order must be a number from 0.');

  for (const key of COLOURS) check(isHex(palette[key]), `The ${key} colour must look like #6E3546.`);
  if (COLOURS.every((key) => isHex(palette[key]))) {
    check(contrast(palette.ink, palette.surface) >= 4.5, 'The ink colour is hard to read on the surface colour.', 'Aim for a contrast of 4.5 to 1.');
    check(contrast(palette.onDeep, palette.deep) >= 4.5, 'The onDeep colour is hard to read on the deep colour.', 'Aim for a contrast of 4.5 to 1.');
  }

  check(isKeyOf(FONTS, fonts.display), `Unknown display font ${quoted(fonts.display)}.`);
  check(isKeyOf(FONTS, fonts.heading), `Unknown heading font ${quoted(fonts.heading)}.`);
  check(typeof fonts.upper === 'boolean', 'Say whether the names are in capitals (fonts.upper).');
  check(!(fonts.upper && isKeyOf(FONTS, fonts.display) && FONTS[fonts.display].upperOk === false), 'This display font is not readable in capitals.');
  check(fonts.scale === undefined || inRange(fonts.scale, 0.5, 2.5), 'The font scale must be between 0.5 and 2.5.');

  const layers = list(art.layers);
  check((layers.length >= 1 || spec.kind === 'custom') && layers.length <= MAX_LAYERS, `The art needs 1 to ${MAX_LAYERS} layers.`);
  layers.slice(0, MAX_LAYERS).forEach((layer, i) => {
    check(isLayerSrc(layer?.src), `Layer ${i + 1}: the picture must be a file under art/ or an uploaded image.`);
    check(inRange(layer?.depth, 0, 1), `Layer ${i + 1}: the depth must be between 0 and 1.`);
    check(LAYER_ANIMS.includes(layer?.anim), `Layer ${i + 1}: unknown movement ${quoted(layer?.anim)}.`);
  });
  check(!art.tint || isHex(art.tint), 'The tint must be empty or a colour like #7C1030.');
  check(art.tintOpacity === undefined || inRange(art.tintOpacity, 0, 1), 'The tint opacity must be between 0 and 1.');

  const { x, y, w } = nameBox;
  check(inRange(x, 0, 100) && inRange(y, 0, 80) && inRange(w, 20, 96), 'The name box needs x from 0 to 100, y from 0 to 80 and w from 20 to 96, in percent.');
  check(!(inRange(x, 0, 100) && inRange(w, 20, 96)) || (x - w / 2 >= 1 && x + w / 2 <= 99), 'The name box reaches outside the picture.');
  check(nameBox.h === undefined || inRange(nameBox.h, 10, 60), 'The name box height must be between 10 and 60 percent.');
  check(nameBox.depth === undefined || inRange(nameBox.depth, 0, 1), 'The name box depth must be between 0 and 1.');
  check(nameBox.tone === undefined || ['light', 'dark'].includes(nameBox.tone), 'The name tone must be "light" or "dark".');
  check(CARDS.includes(spec.card), 'The card must be "ivory" or "night".');
  check(IDS.reveal.has(spec.reveal), `Unknown entrance ${quoted(spec.reveal)}.`, `Use: ${[...IDS.reveal].join(', ')}.`);
  check(IDS.ambient.has(spec.ambient), `Unknown effect ${quoted(spec.ambient)}.`, `Use: ${AMBIENTS.map((ambient) => ambient.id).join(', ')}.`);

  for (const key of TEXTS) check(defaults[key] === undefined || isText(defaults[key], 0, fieldOf(key).max), `The default ${key} can have at most ${fieldOf(key).max} characters.`);
  check(list(defaults.events).length <= MAX_EVENTS, `A template can have at most ${MAX_EVENTS} default events.`);
  list(defaults.events).slice(0, MAX_EVENTS).forEach((event, i) => {
    check(isText(event?.title, 1, 80), `Default event ${i + 1} needs a title of at most 80 characters.`);
    check(Number.isInteger(event?.dayOffset) && Math.abs(event.dayOffset) <= 30, `Default event ${i + 1}: the day must be a whole number from -30 to 30.`);
    check(!event?.time || isTime(event.time), `Default event ${i + 1}: the time must look like 18:30.`);
  });

  aboutFields(spec, say);
  aboutKind(spec, say);
  if (list(spec.occasions).some(isBeforeBirth)) check(!hintsAtBoyOrGirl(normalizeTemplate(spec)), 'A baby shower template must not mention or hint at boy or girl.', 'Take the word out.');
  return problems;
}

/** The same as texts; [] when the template is fine. */
export const validateTemplate = (spec, registry) => templateProblems(spec, registry).map(({ message, fix }) => (fix ? `${message} ${fix}` : message));
