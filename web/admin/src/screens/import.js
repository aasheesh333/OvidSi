// Import: drop a zip, see what it is and what is wrong with it, look at it as a page, then save it as a draft or make it live.
import { readZip, ZIP_LIMITS, ZipTrouble } from '../../../tools/lib/template-zip.mjs';
import { listOf } from '../lib/catalogue.js';
import { codec, dataUrl } from '../lib/codec.js';
import { busy, button, confirmBox, el, icon, notice, say } from '../lib/dom.js';
import { AMBIENTS, REVEALS, STYLES } from '../lib/engine.js';
import { prepare } from '../lib/pictures.js';
import { previewPane } from '../lib/preview.js';
import { assetId, saveTemplate } from '../lib/save.js';
import { changes, check, describe, documentOf, readFiles, templateOf } from '../lib/template-files.js';
import { unsaved } from '../lib/work.js';

const kb = (bytes) => `${Math.max(1, Math.round(bytes / 1024))} KB`;
const findings = (title, list, kind) => list.length > 0 && el('section', { class: `findings is-${kind}` },
  el('h3', {}, icon(kind === 'bad' ? 'triangle-alert' : 'info', 20), title),
  el('ol', {}, list.map(({ message, fix }) => el('li', {}, el('p', {}, message), fix && el('p', { class: 'hint' }, el('b', {}, 'What to do: '), fix)))));

/** Everything the panel knows about a zip before the owner decides. Throws ZipTrouble for a file that is no usable zip. */
async function study(file, data) {
  if (file.size > ZIP_LIMITS.zipBytes) throw new ZipTrouble(`${file.name} has ${Math.round(file.size / 1024 / 1024)} MB. A template zip can have at most 20 MB.`);
  const read = readFiles(await readZip(new Uint8Array(await file.arrayBuffer())));
  if (!read.raw) return { problems: read.problems, advice: [] };
  const registry = data.registry();
  const found = check({ ...read, registry, drafts: data.categories.filter((category) => category.status !== 'live').map((category) => category.id) });
  const template = templateOf(read);
  const made = await prepare({ template, pictures: read.pictures, codec });
  const problems = [...read.problems, ...found.problems, ...made.problems];
  const ids = {};
  const assets = {};
  for (const { name, bytes } of made.pictures) {
    ids[name] = await assetId(String(template.id), bytes);
    assets[ids[name]] = await dataUrl(bytes, 'image/webp');
  }
  const usable = typeof template.id === 'string' && /^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(template.id);
  return { template, made, problems, advice: found.advice, assets, leftOut: read.leftOut, document: usable ? documentOf(template, made.pictures, ids) : null };
}

export function importScreen({ data, store, go }) {
  const stage = el('div', { class: 'stack' });
  let pane = null;
  const leave = () => { pane?.close(); pane = null; unsaved.clear('import'); };

  const input = el('input', { type: 'file', accept: '.zip,application/zip', class: 'sr', tabindex: '-1', onchange: () => { if (input.files[0]) take(input.files[0]); input.value = ''; } });
  const choose = button('Choose a zip file', () => input.click(), { cls: 'amber', glyph: 'upload' });
  const trouble = el('div', { role: 'alert' });
  const drop = el('div', { class: 'drop' }, icon('upload', 34, 1.4),
    el('h2', {}, 'Drop the zip of a template here'),
    el('p', { class: 'soft' }, 'One zip holds everything: template.json, the pictures in art/ and, for a page of its own, layout.html and layout.css.'),
    choose, input);
  for (const name of ['dragenter', 'dragover']) drop.addEventListener(name, (event) => { event.preventDefault(); drop.classList.add('is-over'); });
  for (const name of ['dragleave', 'drop']) drop.addEventListener(name, (event) => { event.preventDefault(); drop.classList.remove('is-over'); });
  drop.addEventListener('drop', (event) => { const [file] = event.dataTransfer?.files ?? []; if (file) take(file); });

  async function take(file) {
    leave();
    trouble.replaceChildren();
    stage.replaceChildren(el('p', { class: 'reading', role: 'status' }, el('span', { class: 'spin' }, icon('loader', 20)), `Reading ${file.name}`));
    try {
      review(file, await study(file, data));
    } catch (error) {
      stage.replaceChildren();
      trouble.replaceChildren(notice(error instanceof ZipTrouble ? error.message : `${file.name} could not be read. Zip the folder of the template again and try once more.`, 'bad'));
      if (!(error instanceof ZipTrouble)) console.error(error);
    }
  }

  function review(file, { template, made, problems, advice, assets, leftOut = [], document }) {
    if (!document) {
      stage.replaceChildren(el('section', { class: 'panel stack' }, el('h2', {}, file.name), findings(problems.length === 1 ? 'One problem to solve first' : `${problems.length} problems to solve first`, problems, 'bad'),
        el('p', { class: 'soft' }, 'Solve this in the folder of the template, zip it again and drop the new file here.')));
      return;
    }
    unsaved.set('import', `${document.name} is not saved yet.`);
    const registry = data.registry();
    const entry = listOf(data.templates).find((one) => one.id === document.id) ?? null;
    const stored = entry?.stored ?? null;
    // What the owner decided here about tier and place outlives a new version of the files.
    const keep = stored ? { tier: entry.spec.tier, order: entry.spec.order } : {};
    const next = { ...document, ...keep };
    const differences = entry ? changes(entry.spec, next) : [];
    const packed = made.quality !== null && made.after < made.before;

    const what = el('section', { class: 'panel' },
      el('h2', {}, document.name), el('p', {}, document.subtitle),
      entry
        ? notice(entry.builtIn && !stored ? `A template with this id is built into the website. Your version takes its place in the gallery.` : `${entry.spec.name} is here already. This is a new version of it; invitations that are already published keep the version they were made with.`)
        : notice('A new template.', 'good'),
      entry && el('div', { class: 'changes' }, el('h3', {}, 'What changes'),
        differences.length ? el('ul', {}, differences.map((line) => el('li', {}, line))) : el('p', { class: 'soft' }, 'Nothing: it is the same as the version that is here.'),
        stored && el('p', { class: 'hint' }, `It stays ${next.tier === 'pro' ? 'Pro' : 'free'} and keeps its place in the gallery, as you set them here.`)),
      el('dl', { class: 'facts' }, describe(next, registry, { reveals: REVEALS, ambients: AMBIENTS, styles: STYLES }).flatMap(([name, value]) => [el('dt', {}, name), el('dd', {}, value)]),
        el('dt', {}, 'Pictures'), el('dd', {}, made.pictures.length ? `${made.pictures.length}, together ${kb(made.after)} of ${kb(made.limit)}${packed ? `. Made smaller here: they came with ${kb(made.before)}.` : ''}` : 'None')));

    const good = problems.length === 0;
    const checked = el('section', { class: 'panel stack' }, el('h2', {}, 'The check'),
      good && notice(advice.length ? 'Nothing stands in the way. A few things are worth a look.' : 'Everything is in order.', 'good'),
      findings(problems.length === 1 ? 'One problem to solve first' : `${problems.length} problems to solve first`, problems, 'bad'),
      findings('Worth a look, but it may stay as it is', advice, 'info'),
      leftOut.length > 0 && el('p', { class: 'hint' }, `Left out, because it is not part of a template: ${leftOut.join(', ')}.`),
      !good && el('p', { class: 'soft' }, 'Solve the problems in the folder of the template, zip it again and drop the new file here.'));

    pane = previewPane({ template: next, registry, categories: data.categories, assets });
    const preview = el('section', { class: 'panel stack import-preview' }, el('h2', {}, 'How it looks'),
      el('p', { class: 'soft' }, 'Drawn the way guests will see it, with made-up people. Try the long names and Hindi before it goes live.'), pane.node);

    const progress = el('p', { class: 'soft', role: 'status' });
    const stopped = el('div', { role: 'alert' });
    const actions = el('div', { class: 'row' });
    const saving = el('section', { class: 'panel stack' }, el('h2', {}, 'Save it'),
      el('p', { class: 'soft' }, good ? 'A draft is seen by you alone. A live template reaches the app and the website within about half an hour.' : 'It can be saved once the problems are solved.'),
      actions, progress, stopped);

    async function save(node, status) {
      if (status === 'draft' && entry?.state === 'live' && !await confirmBox({
        title: 'Take the current one out of the gallery?', yes: 'Save as a draft',
        text: `${entry.spec.name} is in the gallery now. As a draft it leaves the gallery until you make it live again. Invitations that are already published keep working.`,
      })) return;
      stopped.replaceChildren();
      try {
        await busy(node, status === 'live' ? 'Making it live' : 'Saving the draft', () => saveTemplate({
          store, template, pictures: made.pictures, status, existing: stored, keep,
          tell: ({ done, of }) => { progress.textContent = of ? `${done} of ${of} pictures saved` : ''; },
        }));
      } catch (error) {
        const reason = error.cause?.message ?? 'The save did not finish.';
        stopped.replaceChildren(notice(`${reason} ${error.of ? `${error.done} of ${error.of} pictures are saved. ` : ''}Nothing in the gallery has changed. Press the button again to go on where it stopped.`, 'bad'));
        return;
      }
      await data.refreshTemplate(document.id).catch(() => {});
      leave();
      say(status === 'live' ? `${document.name} is live` : `${document.name} is saved as a draft`);
      stage.replaceChildren(el('section', { class: 'panel stack done' }, icon('circle-check', 40, 1.4),
        el('h2', { tabindex: '-1' }, status === 'live' ? `${document.name} is live` : `${document.name} is saved as a draft`),
        el('p', { class: 'soft' }, status === 'live' ? 'The app and the website show it within about half an hour.' : 'Only you can see it. Open it under Templates and turn on "In the gallery" when it is ready.'),
        el('div', { class: 'row' }, button('See all templates', () => go(`#/templates/${document.id}`), { cls: 'amber' }), button('Import another', () => stage.replaceChildren()))));
      stage.querySelector('h2').focus();
    }
    actions.append(
      button('Make it live', (event) => save(event.currentTarget, 'live'), { cls: 'amber', disabled: !good }),
      button('Save as a draft', (event) => save(event.currentTarget, 'draft'), { disabled: !good }));

    stage.replaceChildren(el('div', { class: 'import-grid' }, el('div', { class: 'stack' }, what, checked, saving), preview));
    what.querySelector('h2').tabIndex = -1;
    what.querySelector('h2').focus();
  }

  const node = el('div', { class: 'screen' },
    el('div', { class: 'screen-head' }, el('div', {},
      el('a', { class: 'link back', href: '#/templates' }, icon('arrow-left', 18), 'Templates'),
      el('h1', {}, 'Import a template'))),
    drop, trouble, stage);
  return { node, leave };
}
