import { button, el, glyph } from './dom.js';
import { many, moment } from './format.js';

/** All replies, however many requests that takes. */
async function allReplies(session, id) {
  const rows = [];
  let next = '';
  do {
    const part = await session.api('GET', `/v1/me/pages/${encodeURIComponent(id)}/rsvps${next && `?after=${encodeURIComponent(next)}`}`);
    rows.push(...part.rsvps);
    next = part.next;
  } while (next);
  return rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

// A guest's text that starts like a formula would be run by a spreadsheet.
const cell = (value) => {
  const text = String(value);
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
};

export function csv(rows) {
  const lines = rows.map((row) => [row.guestName, row.attending ? 'Coming' : 'Not coming', row.attending ? row.guestCount : 0, row.message, row.createdAt]);
  // The first character tells Excel that the file is UTF-8, so that Hindi names survive.
  return `\uFEFF${[['Name', 'Reply', 'People', 'Message', 'Received'], ...lines].map((line) => line.map(cell).join(',')).join('\r\n')}\r\n`;
}

function save(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = el('a', { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const count = (value, label) => el('div', { class: 'count glass' }, el('strong', {}, String(value)), el('span', {}, label));

export async function guestsView({ session, load, id }) {
  const [{ pages }, rows] = await Promise.all([load('/v1/me/pages'), allReplies(session, id)]);
  const page = pages.find((other) => other.invitationId === id);
  const coming = rows.filter((row) => row.attending);
  const people = coming.reduce((sum, row) => sum + row.guestCount, 0);
  const head = [
    el('a', { class: 'link lead-link', href: '#pages' }, glyph('arrow-left', 18), 'My pages'),
    el('h1', {}, 'Guests'), el('p', { class: 'under' }, page?.title),
  ];
  if (!rows.length) return [head, el('div', { class: 'card glass' }, el('h2', {}, 'No replies yet'), el('p', { class: 'under' }, 'When a guest replies on your page, you see it here and in the app.'))];

  const list = el('ul', { class: 'guests glass' });
  const filters = [['All', rows], ['Coming', coming], ['Not coming', rows.filter((row) => !row.attending)]];
  const fill = (chosen) => list.replaceChildren(...(chosen.length ? chosen.map((row) => el('li', {},
    el('div', { class: 'guest' }, el('strong', {}, row.guestName), el('span', { class: row.attending ? 'yes' : 'no' }, row.attending ? `Coming, ${many(row.guestCount, 'person', 'people')}` : 'Not coming')),
    row.message && el('p', {}, row.message), el('time', { datetime: row.createdAt }, moment(row.createdAt)))) : [el('li', { class: 'none' }, 'Nobody here.')]));
  fill(rows);
  return [head,
    el('div', { class: 'counts' }, count(people, 'People coming'), count(coming.length, 'Said yes'), count(rows.length - coming.length, 'Cannot come')),
    el('div', { class: 'bar' },
      el('fieldset', { class: 'compare well' }, el('legend', { class: 'sr' }, 'Show'), filters.map(([label, chosen], i) => el('label', {}, el('input', { type: 'radio', name: 'guests', checked: i === 0, onchange: () => fill(chosen) }), el('span', {}, label)))),
      button('Save as a table', () => save(`guests-${page?.slug || 'ovidsi'}.csv`, csv(rows)), { cls: 'clear small', before: 'download' })),
    list];
}
