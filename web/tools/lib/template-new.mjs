// A new template folder that already works, from one of the two starters.
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { STYLES } from '../../engine/vocabulary.js';
import { REGISTRY } from '../../engine/schema/registry.js';
import { WEB } from './bake.mjs';
import { emptyFolder, isTemplateId, Trouble } from './template-folder.mjs';

const STARTER = 'starter';
const MARK = `"${STARTER}/`;

const titled = (id) => id.split('_').map((word) => word[0].toUpperCase() + word.slice(1)).join(' ');
const plan = (events) => events.slice(0, 3).map(({ title, time, dayOffset }) => ({ title: title.en, dayOffset: dayOffset ?? 0, time: time ?? '', venue: '', dress: '' }));

/** newTemplate({ id, category, kind, name, style, into, registry }) -> the folder. registry: with categories that are not built in. */
export function newTemplate({ id, category: wanted = 'invitation', kind = 'scene', name, style, into, registry = REGISTRY }) {
  if (!isTemplateId(id)) throw new Trouble('Give the template an id of lowercase words joined by _, such as: paper_kites. It never changes later.');
  if (!['scene', 'custom'].includes(kind)) throw new Trouble('--kind is scene (the engine draws the page from your pictures) or custom (you write the page too).');
  if (!registry.has(wanted)) throw new Trouble(`There is no category "${wanted}". Use one of: ${registry.categories.map((one) => one.id).join(', ')}.`);
  if (style !== undefined && !STYLES.some((one) => one.id === style)) throw new Trouble(`There is no style "${style}". Use one of: ${STYLES.map((one) => one.id).join(', ')}.`);
  const category = registry.category(wanted);
  const folder = emptyFolder(into ?? id, 'Choose another id, or another place with --out.');

  const from = join(WEB, 'starters', kind);
  cpSync(from, folder, { recursive: true });
  const file = join(folder, 'template.json');
  // Changed as text, so that the file keeps the layout a person can read.
  const starter = JSON.parse(readFileSync(file, 'utf8'));
  const set = (text, key, value) => text.replace(new RegExp(`("${key}": )(?:"[^"]*"|\\[[^\\]\\n]*\\])`), (_, before) => before + JSON.stringify(value));
  let text = readFileSync(file, 'utf8').replaceAll(MARK, `"${id}/`);
  for (const [key, value] of Object.entries({ id, name: name ?? titled(id), occasions: [category.id], hosts: category.hosts[0], style: style ?? starter.style })) text = set(text, key, value);
  const events = plan(category.eventSuggestions).map((event) => `\n      ${JSON.stringify(event).replace(/":/g, '": ').replace(/,"/g, ', "').replace(/^\{/, '{ ').replace(/\}$/, ' }')}`);
  text = text.replace('"events": []', `"events": [${events.join(',')}${events.length ? '\n    ' : ''}]`);
  JSON.parse(text);
  writeFileSync(file, text);
  return folder;
}
