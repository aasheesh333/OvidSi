// What is still missing before a page can go live.

import { fieldOf, isFilled, valueOf } from './fields.js';
import { hasAnswer, normalizeExtraFields } from './extra.js';
import { list } from './shape.js';
import { formOf, isForChild } from './form.js';

const MESSAGES = {
  date: () => 'Choose the date.', time: () => 'Choose the time.', photo: () => 'Choose the cover photo.', photos: () => 'Add at least one photo.',
  events: (label) => `Add at least one entry to "${label}".`, choice: (label) => `Choose an answer for "${label}".`,
};
const messageFor = ({ type, label }) => (MESSAGES[type] ?? ((name) => `Fill in "${name}".`))(label.en);

/** [{ field, message }] in the order of the form, then the template's own questions as 'extra.<key>'. [] when nothing is missing. */
export function missingFor(details, category, template) {
  const given = Object(details);
  const form = formOf(category, given.hosts, { child: isForChild(category, given, Object(template).style), needs: Object(template).needs });
  const missing = form.sections.flatMap((section) => section.fields)
    .filter((field) => field.required && !isFilled(valueOf(given, fieldOf(field.id))))
    .map((field) => ({ field: field.id, message: messageFor(field) }));
  const extra = normalizeExtraFields(Object(template).extraFields)
    .filter((field) => field.required && !hasAnswer(given.extra, field.key))
    .map((field) => ({ field: `extra.${field.key}`, message: messageFor(field) }));
  return [...missing, ...extra];
}
