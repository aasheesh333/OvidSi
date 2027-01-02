import { icon } from '../icons.js';
import { brand, fullFooter } from '../layout.js';
import { count, groups, nameFonts, nameRules, occasionLabel, specOf, stage } from '../designs.js';
import { esc } from '../html.js';

/** The samples a visitor can open. key: its address under /samples/. */
export const SAMPLES = [
  ['temple-wedding', 'sacred_mandir_classic', 'wedding'],
  ['nikah', 'emerald_noor_nikah', 'wedding'],
  ['birthday', 'gubbara_gali', 'birthday'],
  ['garba-night', 'garbo_taal', 'garba'],
  ['naming-ceremony', 'palna_chandni', 'naming'],
  ['housewarming', 'naya_dwar', 'housewarming'],
].map(([key, id, occasion]) => ({ key, occasion, id }));

/** Designs for couples, as different from each other as possible. */
export const WALL = ['blush_peony', 'chandni_mahal', 'girih_mehrab', 'temple_border_silk', 'himalayan_mist_estate', 'rajwadi_darbar_gold', 'pastel_botanical_soiree', 'kailash_divine_union'];

/** One picture per group of celebrations. at: which part of it to show. */
export const TILES = {
  wedding: { id: 'udaipur_lakeside_resort', at: '60% 70%', title: 'Weddings' },
  birthday: { id: 'samundar_party', at: '50% 40%', title: 'Birthdays' },
  party: { id: 'neon_nukkad', at: '50% 40%', title: 'Parties' },
  baby: { id: 'jhoola_kamal', at: '50% 75%', title: 'Baby functions' },
  home: { id: 'kalash_katha', at: '50% 60%', title: 'Home and pooja' },
  other: { id: 'editorial_ivory_monogram', at: '50% 40%', title: 'Anything else' },
};
const DEFAULT_TILE = { id: 'do_dhaage', at: '50% 30%' };
export const tileOf = (group) => TILES[group.id] ?? { ...DEFAULT_TILE, title: group.label };

const androidApp = `<p class="hero-app">${icon('smartphone', 18)}Made in the OvidSi Android app</p>`;

const FACTS = [
  ['An entrance', 'Carved doors, a wax seal, a velvet curtain, a lotus, or a diya your guests light themselves.'],
  ['The date', 'A countdown, gold foil to scratch away, and one tap to save it in a calendar.'],
  ['Every function', 'Each with its own day, time, place and dress code.'],
  ['The way there', 'Directions that open in maps.'],
  ['Your photos and story', 'A small gallery, a film link and a few words about the day.'],
  ['Replies', 'Guests say whether they are coming, how many, and leave a message. You read them in the app or on this website.'],
  ['Your language', 'The whole page in English or Hindi.'],
  ['Nothing to install', 'It opens in any browser, on any phone. Guests need no account.'],
];

function tile(group, files) {
  const { id, at, title } = tileOf(group);
  const names = group.occasions.map((occasion) => occasion.label.toLowerCase()).filter((name) => name !== group.id);
  const text = group.id === 'other' ? 'A general invitation with your own words' : names.length ? names.join(', ').replace(/^./, (letter) => letter.toUpperCase()) : 'First birthdays, milestones and every one between';
  const size = group.id === 'wedding' ? ' big' : group.id === 'other' ? ' wide' : '';
  return `<li class="tile in${size}" data-group="${esc(group.id)}"><img src="${files[`${id}@card.webp`]}" alt="" loading="lazy" decoding="async"><div class="glass"><h3>${esc(title)}</h3><p>${esc(text)}</p></div></li>`;
}

const shown = () => [...SAMPLES.map((sample) => sample.id), ...WALL].map(specOf);

/** What depends on the designs the page shows: their fonts, where their names stand, and which part of a tile's picture counts. */
export const homeStyles = () => [
  nameFonts(shown(), ['OV Classic', 'OV Sans']),
  nameRules(shown()),
  ...groups().map((group) => `.tile[data-group="${group.id}"] img{object-position:${tileOf(group).at}}`),
].join('\n');

export function home(files) {
  const samples = SAMPLES.map((sample) => ({ ...sample, spec: specOf(sample.id) }));
  const wall = WALL.map(specOf);
  const [first] = samples;
  return {
    path: '/', title: 'OvidSi, invitation pages for every celebration',
    description: 'Fill in your details once, choose a design and share one link. Invitation pages for weddings, birthdays, parties, baby functions and housewarmings.',
    style: 'home.css', script: 'home.js',
    head: `<link rel="preload" as="image" href="/_a/art/${first.spec.art.layers[0].src}" fetchpriority="high">\n<link rel="stylesheet" href="${files['home-designs.css']}">\n`,
    body: `<div class="light" aria-hidden="true">${samples.map(({ id }, i) => `<img src="/_a/blur/${id}.webp" alt=""${i ? '' : ' class="is-on"'}>`).join('')}</div>
<header class="top">${brand(files, { href: '/' })}<nav aria-label="Main"><a href="#how">How it works</a><a href="#occasions">Occasions</a><a href="/help">Help</a><a class="glass" href="/account">Your account</a></nav></header>
<main id="main">
<section class="hero">
<div class="hero-show"><div class="phone"><div class="screen" id="screen">${samples.map(({ spec }, i) => stage(spec, { lazy: i > 0, cls: i ? '' : ' is-on' })).join('').replaceAll('<div class="stage">', '<div class="stage" hidden>')}</div></div>
<div class="hero-side"><fieldset class="picker" id="picker"><legend class="sr">Choose a sample</legend>${samples.map(({ key, id, spec, occasion }, i) => `<label><input type="radio" name="sample" value="${key}" data-name="${esc(spec.name)}" data-for="${esc(occasionLabel(occasion))}"${i ? '' : ' checked'}><img src="${files[`${id}@thumb.webp`]}" alt="${esc(`${occasionLabel(occasion)}, ${spec.name}`)}" width="58" height="78"></label>`).join('')}</fieldset>
<p class="now" id="now" aria-live="polite"><strong>${esc(first.spec.name)}</strong>${esc(occasionLabel(first.occasion))}</p></div></div>
<div class="hero-words glass"><h1>Invitations that open like a door</h1><p>Fill in your details once, choose a design and share one link. Your guests tap it, and the celebration opens in their browser.</p><div class="hero-do"><a class="btn amber" id="open" href="/samples/${first.key}">Open a sample${icon('arrow-up-right', 20, 2)}</a>${androidApp}</div></div>
</section>

<section class="part" id="how"><h2>Fill it in once. See it on every design.</h2><p>Write two names below and watch where they go.</p>
<ol class="steps">
<li class="step in"><div class="step-words"><h3><span>Step 1</span>Tell us about the day</h3><p>Names, date, place, functions and photos. You write them once for each occasion, and they stay saved.</p></div>
<form class="try glass" id="try" autocomplete="off"><label class="field"><span>First name</span><input class="well" name="one" maxlength="24" value="Ananya" spellcheck="false"></label><label class="field"><span>Second name</span><input class="well" name="two" maxlength="24" value="Rohan" spellcheck="false"></label></form></li>
<li class="step in"><div class="step-words"><h3><span>Step 2</span>Choose how it looks</h3><p>Every design already carries your details. There are ${count} so far, each drawn for OvidSi. Some are part of OvidSi Pro.</p></div>
<ul class="wall" id="wall" tabindex="0" aria-label="Designs with your names">${wall.map((spec) => `<li>${stage(spec, { picture: files[`${spec.id}@card.webp`] })}<p>${esc(spec.name)}</p></li>`).join('')}</ul></li>
<li class="step in"><div class="step-words"><h3><span>Step 3</span>Share one link</h3><p>Your page goes live at its own address. Change a time or a place later and the link stays the same.</p></div>
<div class="sent glass"><div class="address well">${icon('link', 20)}<span id="address">ananya-rohan.ovidsi.com</span></div><p>Opens in your browser. Nothing to install.</p></div></li>
</ol></section>

<section class="part" id="occasions"><h2>For the big days and the small ones</h2><ul class="tiles">${groups().filter((group) => group.occasions.length).map((group) => tile(group, files)).join('')}</ul></section>

<section class="paper"><div class="paper-in"><h2>What your guests find inside</h2><dl class="facts">${FACTS.map(([name, text]) => `<div><dt>${name}</dt><dd>${text}</dd></div>`).join('')}</dl></div></section>

<section class="part last"><h2>Make the page in the app. Everyone can open it.</h2><p>Creating and editing happens in the OvidSi app for Android. Here on the website you can look after your pages and see who is coming.</p><p class="hero-app">${icon('smartphone', 20)}Android app</p></section>
</main>
${fullFooter(files)}`,
  };
}
