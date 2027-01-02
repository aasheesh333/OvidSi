// Templates and categories made in the admin panel (contract section 11), from the invitation to the guest's page.
// Whatever the panel stored is read as a stranger's: checked before a page goes live with it, and cleaned whenever it is used.
import { describe, expect, it, vi } from 'vitest';
import { REGISTRY, normalizeTemplate } from '../src/engine.js';
import { patch } from '../src/google/firestore.js';
import { forgetPage } from '../src/page-cache.js';
import { categoryDoc, customDoc, db, edit, env, invitation, publish, put, read, realEngine, startPublish, templateDoc, visit, watchFirestore } from './helpers.js';

const newId = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
const site = (slug) => read(db.site(slug));
const refusal = async (inv) => {
  const { status, body } = await startPublish(inv);
  return { status, code: body.error?.code, fields: Object.keys(body.error?.fields ?? {}), message: body.error?.message };
};
/** The page as a data centre draws it that has never seen it. */
const fresh = async (slug) => {
  await forgetPage(slug, env);
  return (await visit(slug)).text();
};
const titleOf = (html) => /<title>([^<]*)<\/title>/.exec(html)[1];
const party = REGISTRY.category('party');
/** A kitty party: one host, and the place must be filled in. */
const kittyParty = (id, over = {}) => categoryDoc(id, {
  form: { ...party.form, required: ['name1', 'date', 'venueName'], optional: party.form?.optional?.filter((field) => field !== 'venueName') },
  copy: { ...party.copy, en: { ...party.copy?.en, invitation: 'Kitty party invitation' } },
  ...over,
});
const hostess = (occasion, over = {}) => ({ occasion, hosts: 'single', name1: 'Nisha', name2: '', ...over });

describe.skipIf(!realEngine)('a category made in the admin panel', () => {
  it('decides what an invitation needs and gives the page its words', async () => {
    const id = newId('kitty');
    await put(db.category(id), kittyParty(id));
    const inv = await invitation(hostess(id, { venueName: '' }));
    expect(await refusal(inv)).toMatchObject({ status: 422, code: 'invalid_details', fields: ['venueName'], message: 'Fill in "Venue".' });

    await edit(inv, { venueName: 'Lake Pavilion' });
    expect((await publish(inv)).status).toBe(200);
    const stored = await site(inv.slug);
    expect(stored.category).toMatchObject({ id, group: 'party', form: { required: ['name1', 'date', 'venueName'] } });
    expect(JSON.stringify(stored.category)).not.toMatch(/admin-uid|"status"|createdAt/);
    expect(titleOf(await fresh(inv.slug))).toBe('Nisha | Kitty party invitation');
  });

  it('is read together with the template, in one call', async () => {
    const id = newId('kitty');
    await put(db.category(id), kittyParty(id));
    const inv = await invitation(hostess(id));
    const calls = watchFirestore();
    expect((await startPublish(inv)).status).toBe(200);
    const reads = calls.filter(({ verb }) => verb === 'batchGet').map(({ body }) => body.documents.map((name) => name.split('/documents/')[1].split('/')[0]));
    expect(reads).toContainEqual(['templates', 'categories']);
    // Invitation and account, their pages, address and tombstone, template and category, then the write.
    expect(calls.map(({ verb }) => verb).sort()).toEqual(['batchGet', 'batchGet', 'batchGet', 'commit', 'runQuery']);
  });

  it('stays with the page when it is changed or deleted, until the page is published again', async () => {
    const id = newId('kitty');
    await put(db.category(id), kittyParty(id));
    const inv = await invitation(hostess(id));
    await publish(inv);
    await db.commit([{ delete: db.category(id) }]);
    expect(titleOf(await fresh(inv.slug))).toBe('Nisha | Kitty party invitation');

    // Nobody knows the category any more: it keeps its name and reads as a general invitation.
    await edit(inv, { venueName: '' });
    expect((await publish(inv, {})).status).toBe(200);
    const stored = await site(inv.slug);
    expect(stored).not.toHaveProperty('category');
    expect(stored.details.occasion).toBe(id);
    expect(titleOf(await fresh(inv.slug))).toBe('Nisha | Invitation');
  });

  it('counts for nothing while it is a draft or has something wrong with it', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      for (const over of [{ status: 'draft' }, { copy: { en: {}, hi: {} } }, { label: 'Kitty party' }, { status: undefined }]) {
        const id = newId('kitty');
        await put(db.category(id), kittyParty(id, over));
        const inv = await invitation(hostess(id, { venueName: '' }));
        expect((await publish(inv)).status, JSON.stringify(over)).toBe(200);
        expect(await site(inv.slug)).not.toHaveProperty('category');
        expect(titleOf(await fresh(inv.slug))).toBe('Nisha | Invitation');
      }
      // A draft is no fault. The two that are wrong are named in the log, for whoever looks after the panel.
      expect(new Set(log.mock.calls.filter(([what]) => what === 'category').map(([, which]) => which)).size).toBe(2);
    } finally {
      log.mockRestore();
    }
  });

  it('can change what a built-in category asks for', async () => {
    const pooja = REGISTRY.category('pooja');
    const inv = await invitation({ occasion: 'pooja', venueName: '' });
    expect((await startPublish(inv)).status).toBe(200);
    await put(db.category('pooja'), categoryDoc('pooja', { ...pooja, form: { ...pooja.form, required: [...pooja.form.required, 'venueName'], optional: pooja.form.optional.filter((field) => field !== 'venueName') } }));
    try {
      expect(await refusal(inv)).toMatchObject({ status: 422, fields: ['venueName'] });
    } finally {
      await db.commit([{ delete: db.category('pooja') }]);
    }
  });
});

describe.skipIf(!realEngine)('a template made in the admin panel', () => {
  const question = { key: 'returnGift', type: 'text', label: { en: 'Return gift note', hi: 'उपहार' }, hint: '', max: 120, required: true, options: [] };

  it('asks for the fields it needs and for answers to its own questions', async () => {
    const id = newId('asking');
    await put(db.template(id), templateDoc(id, { needs: ['story'], extraFields: [question] }));
    const inv = await invitation({ templateId: id });
    expect(await refusal(inv)).toMatchObject({ status: 422, code: 'invalid_details', fields: ['extra.returnGift', 'story'] });

    await edit(inv, { story: 'We met at a wedding in Jaipur.', extra: { returnGift: 'A small plant for every guest', older: 'kept from another design' } });
    expect((await publish(inv)).status).toBe(200);
    expect((await site(inv.slug)).details.extra).toEqual({ returnGift: 'A small plant for every guest', older: 'kept from another design' });
    const html = await fresh(inv.slug);
    expect(html).toContain('A small plant for every guest');
    expect(html).not.toContain('kept from another design');
  });

  it.each([
    ['text that is hard to read', (id) => templateDoc(id, { palette: { ...templateDoc(id).palette, ink: '#FFFFFF', surface: '#FFFFFF' } })],
    ['a hint at boy or girl before the birth', (id) => templateDoc(id, { occasions: ['babyshower'], subtitle: 'For our little prince' })],
    ['script in its layout', (id) => customDoc(id, '<ov-names></ov-names><script>alert(1)</script><ov-rest></ov-rest>')],
    ['an address of another host in its style', (id) => customDoc(id, '<ov-names></ov-names><ov-rest></ov-rest>', 'p{background:url(https://elsewhere.example/a.png)}')],
    ['hardly anything in it', () => ({ status: 'live', name: 'Ours' })],
  ])('is not used with %s', async (_, make) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const id = newId('wrong');
      await put(db.template(id), make(id));
      expect(await refusal(await invitation({ templateId: id }))).toMatchObject({ status: 422, code: 'template_not_found', message: 'This template is no longer available. Please choose another.' });
      expect(log.mock.calls.filter(([what, which]) => what === 'template' && which === id)).toHaveLength(1);
    } finally {
      log.mockRestore();
    }
  });

  it('may ask questions of every kind', async () => {
    const id = newId('curious');
    const options = [{ id: 'retro', label: { en: 'Retro', hi: 'रेट्रो' } }, { id: 'neon', label: { en: 'Neon', hi: 'नियॉन' } }];
    const kinds = ['text', 'longtext', 'number', 'date', 'time', 'url', 'choice', 'toggle'];
    const extraFields = kinds.map((type, i) => ({ ...question, key: `question${i}`, type, required: false, ...(type === 'choice' && { options }) }));
    // Saved as the engine cleans it, which is what the admin panel does.
    await put(db.template(id), { ...templateDoc(id), ...normalizeTemplate(templateDoc(id, { extraFields })) });
    const inv = await invitation({ templateId: id });
    expect((await publish(inv)).status).toBe(200);
    expect((await site(inv.slug)).template.extraFields.map(({ type }) => type)).toEqual(kinds);
  });

  it('may be for categories this Worker has not read', async () => {
    const id = newId('kitty_only');
    await put(db.template(id), templateDoc(id, { occasions: [newId('kitty'), newId('tambola')] }));
    expect((await publish(await invitation({ templateId: id }))).status).toBe(200);
  });

  it('is stored with the page as the engine cleaned it, never as it was found', async () => {
    const id = newId('ours');
    const found = { ...templateDoc(id), name: '  Ours  ', note: '<script>alert(1)</script>', palette: { ...templateDoc(id).palette, glow: 'red' }, order: '12' };
    await put(db.template(id), found);
    const inv = await invitation({ templateId: id });
    expect((await publish(inv)).status).toBe(200);
    const stored = await site(inv.slug);
    expect(stored.template).toEqual(normalizeTemplate({ ...found, id }));
    expect(JSON.stringify(stored.template)).not.toMatch(/admin-uid|alert|glow|"status"/);
  });

  it('keeps the version a page was published with, also when the template is gone', async () => {
    const id = newId('versions');
    const version = (words) => customDoc(id, `<ov-names></ov-names><p>${words}</p><ov-rest></ov-rest>`);
    await put(db.template(id), version('first version'));
    const inv = await invitation({ templateId: id });
    await publish(inv);
    expect(await fresh(inv.slug)).toContain('first version');

    await db.commit([patch(db.template(id), { layout: version('second version').layout, updatedAt: new Date() })]);
    expect(await fresh(inv.slug)).toContain('first version');
    await publish(inv, {});
    expect(await fresh(inv.slug)).toContain('second version');

    await db.commit([{ delete: db.template(id) }]);
    expect(await fresh(inv.slug)).toContain('second version');
    await edit(inv, { name1: 'Ashwini' });
    expect((await publish(inv, {})).status).toBe(200);
    const html = await fresh(inv.slug);
    expect(html).toContain('second version');
    expect(html).toContain('Ashwini');
    expect((await startPublish(await invitation({ templateId: id }))).body.error.code).toBe('template_not_found');
  });

  it('is cleaned again every time its page is drawn, whatever the database holds by then', async () => {
    const id = newId('layout');
    await put(db.template(id), customDoc(id, '<ov-names></ov-names><p>as it was checked</p><ov-rest></ov-rest>'));
    const inv = await invitation({ templateId: id });
    await publish(inv);
    const { template } = await site(inv.slug);
    expect(template.layout.html).toBe('<ov-names></ov-names><p>as it was checked</p><ov-rest></ov-rest>');

    const hostile = '<ov-names></ov-names><p onclick="alert(1)">still here</p><script>alert(2)</script><img src="https://elsewhere.example/a.png" onerror="alert(3)"><iframe src="https://elsewhere.example"></iframe><ov-rest></ov-rest>';
    await db.commit([patch(db.site(inv.slug), { template: { ...template, layout: { html: hostile, css: 'p{background:url(https://elsewhere.example/b.png)}' } } })]);
    const html = await fresh(inv.slug);
    expect(html).toContain('still here');
    expect(html).not.toMatch(/alert\(|onclick|onerror|<iframe|elsewhere\.example/);
  });

  it('needs no picture, and a page says which uploaded pictures it uses', async () => {
    const [bare, painted] = [newId('bare'), newId('painted')];
    await put(db.template(bare), customDoc(bare, undefined, undefined, { art: { layers: [], tint: '', tintOpacity: 0 } }));
    const plain = await invitation({ templateId: bare });
    expect((await publish(plain)).status).toBe(200);
    expect(await site(plain.slug)).not.toHaveProperty('assets');
    const html = await fresh(plain.slug);
    expect(html).toContain('Asha');
    expect(html).not.toContain('og:image');

    const layer = (src) => ({ src, depth: 0.2, anim: 'none' });
    await put(db.template(painted), templateDoc(painted, { art: { layers: [layer('db:back_1'), layer('blush_peony/front.webp'), layer('db:front_1'), layer('db:back_1')], tint: '', tintOpacity: 0 } }));
    const art = await invitation({ templateId: painted });
    expect((await publish(art)).status).toBe(200);
    expect((await site(art.slug)).assets).toEqual(['back_1', 'front_1']);
    expect(await fresh(art.slug)).toContain(`og:image" content="https://${art.slug}.ovidsi.com/v1/assets/back_1"`);
  });
});
