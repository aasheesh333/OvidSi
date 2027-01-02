// Writes engine_name_sizes.json: how large the engine sets a few names on every design that comes with the app.
// shared_test.dart holds the names on the posters against it. Run after web/engine/page/names.js, the fonts or the
// designs change:
//   node test/features/shared/fixtures/make_name_sizes.mjs        (from mobile/)
import { writeFileSync } from 'node:fs';
import { CATALOG, resolveTemplate } from '../../../../../web/engine/index.js';
import { fitNames } from '../../../../../web/engine/page/names.js';

const couples = { sample: ['Ananya', 'Rohan'], long: ['Venkatasubramanian', 'Maria Antonietta Fernandes'], hindi: ['अनन्या', 'विश्वनाथन'] };
const singles = { sample: ['Aarav'], long: ['Aishwarya Lakshmi Venkataraghavan'], hindi: ['आरव'] };

const sizes = {};
for (const { id } of CATALOG) {
  const spec = resolveTemplate(id);
  sizes[id] = {};
  for (const [name, names] of Object.entries(spec.hosts === 'single' ? singles : couples)) {
    // A poster has no headline under the names.
    const fit = fitNames(names, '', spec, name === 'hindi' ? 'hi' : 'en');
    sizes[id][name] = { names, size: fit.size, lines: fit.names.map((lines) => lines.length) };
  }
}
const rows = Object.entries(sizes).map(([id, row]) => ` ${JSON.stringify(id)}: ${JSON.stringify(row)}`);
writeFileSync(new URL('engine_name_sizes.json', import.meta.url), `{\n${rows.join(',\n')}\n}\n`);
