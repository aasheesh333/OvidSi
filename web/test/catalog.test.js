import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATALOG, FIELDS, FORM_GROUPS, OCCASIONS, REGISTRY, resolveTemplate, validateTemplate } from '../engine/index.js';
import { aliasOf } from '../templates/aliases.js';

const WEB = fileURLToPath(new URL('..', import.meta.url));

// Every template of the contract's section 10, free ones first.
const FREE = `sacred_mandir_classic mangal_ganpati_utsav deepmala_dwar marigold_jharokha emerald_noor_nikah girih_mehrab swarna_mandapam_classic alpona_crimson_heritage
pulli_vaasal blush_peony pastel_botanical_soiree editorial_ivory_monogram himalayan_mist_estate genda_phool_haldi_utsav hathphool lifafa_roka pehla_tara gubbara_gali
disco_raat neon_nukkad garbo_taal jhoola_kamal palna_chandni naya_dwar`.split(/\s+/);
const PRO = `sacred_mandir_signature sacred_mandir_royale kailash_divine_union vrindavan_peacock_flute maharaja_velvet_darbar pink_city_haveli_royale rajwadi_darbar_gold
chandni_mahal swagat_jhoomar shahi_zardozi_walima nizam_pearl_crescent golden_sarovar_heritage chinar_valley_heritage temple_border_silk mor_bangdi_silk bandhani_royal_utsav
atelier_botanical_couture white_rose_chapel_vows do_dhaage udaipur_lakeside_resort goa_palms_sunset_vows starry_night_sangeet_gala jungle_jamboree chanda_rocket samundar_party
golden_hour chevron_lift kalash_katha pachees_pachaas`.split(/\s+/);

test('all 37 ids of the old app lead to a template of the same or a more generous tier', () => {
  const kotlin = readFileSync(join(WEB, '../app/src/main/java/com/example/data/OvidSiModels.kt'), 'utf8');
  const old = [...kotlin.matchAll(/WeddingTemplate\(\s*id = "(\w+)"[\s\S]*?tier = "(\w+)"/g)].map(([, id, tier]) => ({ id, tier }));
  assert.equal(old.length, 37);
  for (const { id, tier } of old) {
    const target = aliasOf(id);
    assert.ok(tier === 'free' ? FREE.includes(target) : FREE.includes(target) || PRO.includes(target), `${id} -> ${target}`);
    if (CATALOG.some((t) => t.id === target)) assert.equal(resolveTemplate(id).id, target);
  }
});

test('the catalogue is valid, unique and in order', () => {
  assert.equal(new Set(CATALOG.map((t) => t.id)).size, CATALOG.length);
  for (const spec of CATALOG) {
    assert.deepEqual(validateTemplate(spec), [], spec.id);
    assert.ok([...FREE, ...PRO].includes(spec.id), `${spec.id} is not an id of the contract`);
    assert.equal(spec.tier, FREE.includes(spec.id) ? 'free' : 'pro', `${spec.id} has the wrong tier`);
  }
  assert.deepEqual(CATALOG.map((t) => t.order), CATALOG.map((t) => t.order).sort((a, b) => a - b));
});

test('templates from the database win, unknown ids give null', () => {
  assert.equal(resolveTemplate('mine', [{ id: 'mine', name: 'Mine' }]).name, 'Mine');
  assert.equal(resolveTemplate('no_such_template'), null);
  assert.equal(resolveTemplate(undefined), null);
});

test('validateTemplate says what is wrong', () => {
  const good = structuredClone(CATALOG[0]);
  const says = (change, pattern) => {
    const spec = structuredClone(good);
    change(spec);
    assert.ok(validateTemplate(spec).some((p) => pattern.test(p)), `${pattern}: ${validateTemplate(spec)}`);
  };
  says((t) => { t.id = 'Bad Id'; }, /id must be/);
  says((t) => { t.occasions = []; }, /at least one occasion/);
  says((t) => { t.palette.ink = '#F0E0D0'; }, /hard to read/);
  says((t) => { t.fonts.display = 'comic'; }, /Unknown display font/);
  says((t) => { t.fonts = { ...t.fonts, display: 'great_vibes', upper: true }; }, /not readable in capitals/);
  says((t) => { t.art.layers[0].src = '../secret.webp'; }, /Layer 1: the picture/);
  says((t) => { t.nameBox = { x: 90, y: 50, w: 60 }; }, /outside the picture/);
  says((t) => { t.reveal = 'explode'; }, /Unknown entrance/);
  says((t) => { t.occasions = ['babyshower']; t.subtitle = 'Is it a boy'; }, /boy or girl/);
  says((t) => { t.defaults.events[0].time = '9am'; }, /time must look like/);
  assert.deepEqual(validateTemplate(null), ['The template is empty.']);
});

test('no name of another maker is anywhere under web/', () => {
  const names = ['emFyZXFpYQ==', 'cGVobGFraGF0', 'cGVobGEga2hhdA=='].map((word) => Buffer.from(word, 'base64').toString());
  const files = (folder) => readdirSync(folder).flatMap((name) => {
    if (name === 'node_modules' || name === '.cache') return [];
    const path = join(folder, name);
    return statSync(path).isDirectory() ? [path, ...files(path)] : [path];
  });
  for (const path of files(WEB)) {
    const text = path.toLowerCase() + (statSync(path).isFile() && !/\.(webp|woff2|png|ttf)$/.test(path) ? readFileSync(path, 'utf8').toLowerCase() : '');
    for (const name of names) assert.ok(!text.includes(name), path);
  }
});

test('the app gets the form, the categories and every template from the build', () => {
  const built = JSON.parse(readFileSync(join(WEB, '../mobile/assets/catalog.json'), 'utf8'));
  const old = 'mobile/assets/catalog.json is out of date: npm run build';
  assert.deepEqual([built.formGroups, built.fields, built.categories, built.categoryGroups], JSON.parse(JSON.stringify([FORM_GROUPS, FIELDS, REGISTRY.categories, REGISTRY.groups])), old);
  assert.deepEqual(built.templates.map(({ sample, ...spec }) => spec), CATALOG, old);
  assert.deepEqual(built.occasions.map(({ id }) => id), OCCASIONS.map(({ id }) => id), old);
});
