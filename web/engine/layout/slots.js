// Everything a custom layout can show (contract section 11.3), with one line each for the guide.
// `shows` lists the pieces of the host's details that a guest sees through it. A piece is a field id, or a part of one
// such as events.venue. <ov-rest> draws every filled piece that the layout did not show. Names are never changed.

const slot = (name, about, shows = []) => ({ name, about, shows });

export const SLOTS = [
  slot('name1', 'The name that comes first on the page. The host chooses the order.', ['name1']),
  slot('name2', 'The second name; empty when there is only one.', ['name2']),
  slot('names', 'Both names on one line, joined by & or और.', ['name1', 'name2']),
  slot('initials', 'The first letter of each name, such as A & R.'),
  slot('age', 'The age as a number, for a birthday or an anniversary.', ['age']),
  slot('headline', 'The line under the names. Our own wording when the host left it empty.', ['headline', 'age']),
  slot('family1', 'Hosts or parents of the first name.', ['family1']),
  slot('family2', 'Hosts or parents of the second name.', ['family2']),
  slot('blessing', 'The opening line.', ['blessing']),
  slot('welcome', 'The welcome note, up to 500 letters, with its line breaks.', ['welcome']),
  slot('story', 'The story, up to 800 letters, with its line breaks.', ['story']),

  slot('date.long', 'The date in words: 18 December 2027.', ['date.day', 'date.month']),
  slot('date.weekday', 'Saturday.'),
  slot('date.day', 'The day as a number: 18.', ['date.day']),
  slot('date.month', 'December.', ['date.month']),
  slot('date.monthShort', 'Dec. In Hindi the whole word.', ['date.month']),
  slot('date.year', '2027.'),
  slot('date.iso', 'The date for the datetime attribute of a <time>.'),
  slot('time', 'The hour: 6:00 pm.', ['time']),

  slot('venueName', 'The name of the place.', ['venueName']),
  slot('venueQuery', 'The address for the map, when the host gave one.', ['venueQuery']),
  slot('dressCode', 'What to wear, up to 300 letters.', ['dressCode']),
  slot('nearby', 'The places nearby on one line.', ['nearby']),
  slot('film', 'The address of the film as text. <ov-film> is the button.', ['film']),
  slot('contactName', 'Who guests can ask.', ['contactName']),
  slot('contactPhone', 'Their number as text. <ov-contact> has the buttons.', ['contactPhone']),
  slot('hashtag', 'The hashtag with its #.', ['hashtag']),
];

/** Lists for {{#each}}. Inside one, its own slots come first and the slots of the page still work. */
export const LISTS = [
  {
    name: 'events', about: 'The plan, in order.', items: [
      slot('title', 'The name of this part.', ['events.title']),
      slot('date', 'Its date in words.', ['events.day', 'events.month']),
      slot('weekday', 'Its weekday.'),
      slot('day', 'Its day as a number.', ['events.day']),
      slot('month', 'Its month, short.', ['events.month']),
      slot('time', 'Its hour.', ['events.time']),
      slot('venue', 'Its place.', ['events.venue']),
      slot('dress', 'What to wear to it.', ['events.dress']),
      slot('query', 'Its address for the map. <ov-map-button> is the button.', ['events.query']),
      slot('number', '1, 2, 3.'),
    ],
  },
  { name: 'photos', about: 'The photos. Put <ov-photo></ov-photo> inside.', items: [slot('number', '1, 2, 3.')] },
  { name: 'places', about: 'The places nearby, one by one.', items: [slot('place', 'The name of the place.', ['nearby']), slot('number', '1, 2, 3.')] },
  {
    name: 'people', about: 'One entry per name, in the order of the page.', items: [
      slot('name', 'The name.', ['person.name']),
      slot('family', 'The family that belongs to it.', ['person.family']),
      slot('initial', 'The first letter.'),
      slot('number', '1 or 2.'),
    ],
  },
];

/** Only for {{#if}}. Every slot and every list can be used there too. */
export const CONDITIONS = [
  slot('date', 'A date is set.'),
  slot('cover', 'There is a cover photo.'),
  slot('showCountdown', 'The countdown is switched on and there is a date.'),
  slot('showScratch', 'The gold foil is switched on, there is a date and the day has not passed.'),
  slot('showRsvp', 'Guests can reply.'),
  slot('lang.hi', 'The page is in Hindi.'),
];

/** Words of the page in its language, fitted to the occasion. Use them instead of writing words into the layout. */
export const WORDS = [
  slot('t.invitation', 'Party invitation.'),
  slot('t.lead', 'The line above the date: The party.'),
  slot('t.until', 'Above the countdown: Until the party.'),
  slot('t.families', 'Above the hosts: Hosted by.'),
  slot('t.story', 'Above the story.'),
  slot('t.schedule', 'Above the plan: The plan.'),
  slot('t.gallery', 'Above the photos.'),
  slot('t.film', 'Above the film.'),
  slot('t.dress', 'Above what to wear: Dress code.'),
  slot('t.nearby', 'Above the places nearby.'),
  slot('t.rsvp', 'Above the reply form.'),
  slot('t.questions', 'Above the contact: Questions.'),
  slot('t.share', 'Above the hashtag.'),
  slot('t.and', '& in English, और in Hindi.'),
];

/**
 * Ready parts. `once`: only one on a page. `inside`: draws the entry of the list it stands in.
 * `inline`: may stand in a line of text, so also inside <p> and headings.
 * `parts` are the elements a layout can style, for example .reply button { ... } for <ov-rsvp class="reply">.
 */
const part = (tag, about, shows, rest) => ({ tag, about, shows, options: {}, parts: '', once: false, inline: false, inside: [], ...rest });
export const COMPONENTS = [
  part('ov-names', 'The names, as large as the name box of template.json allows, never cut off.', ['name1', 'name2'], { once: true, parts: 'h1, span, i' }),
  part('ov-countdown', 'Days, hours, minutes and seconds to the day.', ['showCountdown'], { once: true, parts: 'section, p, div, b, span' }),
  part('ov-scratch-date', 'Gold foil over the date; guests rub it off.', ['showScratch'], { once: true, parts: 'section, span, canvas, button' }),
  part('ov-calendar-button', 'Adds the day, or the entry of the plan it stands in, to the calendar.', [], { inside: ['events'], inline: true, parts: 'a, svg' }),
  part('ov-map-button', 'Opens the map at the place, or at the place of the entry it stands in.', ['venueQuery'], { inside: ['events'], inline: true, parts: 'a, svg' }),
  part('ov-events', 'The whole plan as a list.', ['events.title', 'events.day', 'events.month', 'events.time', 'events.venue', 'events.dress', 'events.query'], { once: true, parts: 'section, h2, ol, li, div, b, span, h3, p, a' }),
  part('ov-gallery', 'All photos as a mosaic; a tap shows one large.', ['photos'], { once: true, parts: 'section, h2, div, button, img' }),
  part('ov-photo', 'One photo: the cover, number="2" for the second one, or the entry of photos it stands in.', [], { inside: ['photos'], options: { number: /^[1-6]$/ }, inline: true, parts: 'img' }),
  part('ov-film', 'The button that plays the film.', ['film'], { once: true, parts: 'a, span, svg, p' }),
  part('ov-rsvp', 'The reply form.', ['showRsvp'], { once: true, parts: 'section, h2, form, label, span, input, textarea, fieldset, output, button, p' }),
  part('ov-contact', 'The name to ask, with buttons to call and to write.', ['contactName', 'contactPhone'], { once: true, parts: 'section, h2, p, div, a' }),
  part('ov-art', 'A picture of art.layers, by its place in the list: layer="1".', [], { options: { layer: /^[1-8]$/ }, inline: true, parts: 'img' }),
  part('ov-rest', 'Everything the host filled in that the layout has not shown. Put it before the end of the page.', [], { once: true, parts: 'section, h2, p' }),
];

/** Variables the engine sets for every layout. All others that a layout makes up are its own. */
export const VARIABLES = [
  { names: ['color-ink', 'color-accent', 'color-surface', 'color-wash', 'color-deep', 'color-on-deep'], about: 'The palette of template.json.' },
  { names: ['font-names', 'font-heading', 'font-text'], about: 'The fonts of template.json, each with its Hindi partner.' },
  { names: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `art-${n}`), about: 'The pictures of art.layers, for background-image.' },
  { names: ['unit'], about: 'One of 390 parts of the page width, at most 480 px wide: calc(560*var(--unit)) is the height of the poster.' },
  { names: ['safe-top', 'safe-bottom'], about: 'The space a phone keeps for itself at the edges.' },
  { names: ['card-a', 'card-b', 'card-ink', 'card-text'], about: 'Set them on a component: top and bottom of its card, headings, text.' },
  { names: ['fill', 'fill-hi', 'on-fill'], about: 'Set them on a component: a filled button, its light edge, its text.' },
  { names: ['field', 'well', 'line'], about: 'Set them on a component: input fields, the track of a switch, thin lines.' },
];

export const EXTRA = /^extra\.[a-z][A-Za-z0-9]{1,31}$/;

export const slotOf = new Map([...SLOTS, ...WORDS].map((s) => [s.name, s]));
export const listOf = new Map(LISTS.map((l) => [l.name, new Map(l.items.map((s) => [s.name, s]))]));
export const conditionOf = new Map(CONDITIONS.map((s) => [s.name, s]));
export const componentOf = new Map(COMPONENTS.map((c) => [c.tag, c]));
export const PUBLIC_VARIABLES = new Set(VARIABLES.flatMap((v) => v.names));
