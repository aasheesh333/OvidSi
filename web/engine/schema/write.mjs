// Writes the two JSON Schemas and, when it exists, the tables of docs/TEMPLATES.md. node web/engine/schema/write.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SCHEMAS, schemaText } from './schemas.js';
import { fillTables } from './docs-tables.js';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));

export function writeSchemaFiles() {
  for (const [name, build] of Object.entries(SCHEMAS)) writeFileSync(here(name), schemaText(build()));
  const guide = here('../../../docs/TEMPLATES.md');
  if (existsSync(guide)) writeFileSync(guide, fillTables(readFileSync(guide, 'utf8')));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeSchemaFiles();
