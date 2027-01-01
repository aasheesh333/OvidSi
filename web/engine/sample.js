// Fictional details for previews of a template nobody has filled in yet.

import { REGISTRY } from './schema/registry.js';
import { normalizeDetails } from './details.js';
import { normalizeTemplate } from './template.js';
import { addDays, wallClock } from './dates.js';

/** The Saturday closest to a year from now. */
function yearAhead(now) {
  const date = addDays(wallClock(now).date, 364);
  return addDays(date, 6 - new Date(`${date}T00:00:00Z`).getUTCDay());
}

/** registry: when occasion is a category from the database. An occasion it does not know gives a general invitation. */
export function sampleDetails(occasion, template, now = Date.now(), registry = REGISTRY) {
  const spec = normalizeTemplate(template);
  const wanted = occasion ?? spec.occasions[0];
  const category = registry.category(wanted);
  const hosts = spec.occasions.includes(wanted) ? spec.hosts : category.hosts[0];
  const date = yearAhead(now);
  const { events: usualEvents, ...sample } = registry.sample(category, { hosts, style: spec.style });
  const own = wanted === spec.occasions[0];
  const { events, ...words } = own ? spec.defaults : { ...spec.defaults, blessing: '', welcome: '', events: usualEvents };
  const given = Object.fromEntries(Object.entries(words).filter(([, value]) => value));
  return normalizeDetails({
    schema: 2, occasion: category.id, hosts, date, tz: 'Asia/Kolkata', language: 'en', reveal: spec.reveal, ...sample, ...given,
    events: events.map(({ dayOffset, ...event }) => ({ ...event, date: addDays(date, dayOffset), query: '' })),
  }, registry);
}
