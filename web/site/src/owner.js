// What only the owner can say: owner.json. An empty value is never guessed. It is marked on the page and printed by the build.

import { readFileSync } from 'node:fs';
import { esc } from './html.js';

/** key: [what it is, whether the site may go live without it]. */
export const FIELDS = {
  businessName: ['Business or owner name', false],
  address: ['Postal address', false],
  contactEmail: ['Contact email', false],
  contactPhone: ['Contact phone number', true],
  grievanceName: ['Grievance contact name', false],
  grievanceEmail: ['Grievance contact email', false],
  gstin: ['GST number, if registered', true],
  governingCity: ['City whose courts decide disputes', false],
  legalUpdated: ['Date of the legal texts, such as 15 January 2027', false],
  refundDays: ['Days a buyer has to ask for a refund', false],
  paymentRecordYears: ['Years payment records are kept', false],
};

export function readOwner(file) {
  const values = JSON.parse(readFileSync(file, 'utf8'));
  const unknown = Object.keys(values).filter((key) => !(key in FIELDS));
  if (unknown.length) throw new Error(`owner.json has unknown fields: ${unknown.join(', ')}`);
  const value = (key) => String(values[key] ?? '').trim();
  const mark = (key) => `<mark class="owner">${esc(FIELDS[key][0])}: to be added by the owner</mark>`;
  return {
    has: (key) => value(key) !== '',
    missing: Object.keys(FIELDS).filter((key) => !value(key)).map((key) => ({ key, label: FIELDS[key][0], optional: FIELDS[key][1] })),
    /** The value, safe for HTML, or a marked gap. */
    say: (key) => (value(key) ? esc(value(key)) : mark(key)),
    /** The value as a mailto link, or a marked gap. */
    mail: (key) => (value(key) ? `<a href="mailto:${esc(value(key))}">${esc(value(key))}</a>` : mark(key)),
  };
}
