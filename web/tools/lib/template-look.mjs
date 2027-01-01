// The rules for a template that need eyes: is every detail there, can it be read, does it fit.
import { withPage } from './browser.mjs';
import { casesOf, categoriesOf, markersFor } from './template-cases.mjs';
import { makeStage, pageOf } from './template-stage.mjs';
import { list } from '../../engine/schema/shape.js';

const PHONE = { width: 390, height: 844 };
const SMALL = 320;
const TALLEST = 16000;
/** Where else a custom layout is read: CSS can hide things on a wide screen, in the dark or while things move. */
const OTHER_VIEWS = [
  { name: 'On a small phone in dark mode', width: 320, height: 640, colorScheme: 'dark', reducedMotion: 'reduce' },
  { name: 'On a tablet', width: 820, height: 1180, colorScheme: 'light', reducedMotion: 'reduce' },
  { name: 'On a computer, with movement', width: 1440, height: 900, colorScheme: 'light', reducedMotion: 'no-preference' },
];
const problem = (message, fix = '') => ({ level: 'error', message, fix });
const quoted = (text) => `"${text.length > 42 ? `${text.slice(0, 40)}...` : text}"`;

/** Runs in the page. Everything a guest can read, with its place and its look. */
function readPage() {
  const shown = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: false });
  const layout = document.getElementById('ov-layout');
  const nameOf = (el) => {
    for (let at = el; at && at !== document.body; at = at.parentElement) {
      const own = [...at.classList].find((name) => name.startsWith('l-'));
      if (own) return `.${own.slice(2)}${at === el ? '' : ` ${el.localName}`}`;
      if (at.localName.startsWith('ov-')) return `<${at.localName}>${at === el ? '' : ` ${el.localName}`}`;
    }
    return el.className && typeof el.className === 'string' ? `.${el.className.split(' ')[0]}` : el.localName;
  };
  const clippers = (el) => {
    const out = [];
    for (let at = el.parentElement; at && at !== document.body; at = at.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(at);
      if (overflowX !== 'visible' || overflowY !== 'visible') out.push(at.getBoundingClientRect());
    }
    return out;
  };
  const touches = (r) => (box) => r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top;
  /** Shown, of some size, and not cut away by a box around it. */
  const inSight = (el) => {
    if (!shown(el)) return false;
    const inside = clippers(el);
    return [...el.getClientRects()].some((r) => r.width > 8 && r.height > 8 && inside.every(touches(r)));
  };
  const texts = [];
  const walk = document.createTreeWalker(document.getElementById('ov-page'), NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const text = node.data.replace(/\s+/g, ' ').trim();
    const el = node.parentElement;
    if (!text || !shown(el) || el.closest('.ov-vh')) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
    if (!rects.length) continue;
    const style = getComputedStyle(el);
    const broken = [...node.data.matchAll(/[\p{L}\p{M}]+/gu)].find(({ 0: word, index }) => {
      if (word.length > 14) return false;
      range.setStart(node, index);
      range.setEnd(node, index + word.length);
      const lines = [...range.getClientRects()].filter((r) => r.width > 1);
      return lines.some((line) => line.top >= lines[0].bottom - 2);
    })?.[0];
    let opacity = 1;
    for (let at = el; at; at = at.parentElement) opacity *= Number(getComputedStyle(at).opacity);
    const inside = clippers(el);
    const visible = rects.filter((r) => inside.every(touches(r)));
    texts.push({
      text, broken, where: nameOf(el), inLayout: Boolean(layout?.contains(el)), inComponent: Boolean(el.closest('ov-countdown,ov-events,ov-gallery,ov-rsvp,ov-film,ov-contact,ov-scratch-date,ov-rest')) || !layout,
      skip: Boolean(el.closest('[aria-hidden="true"],#ov-scratch')), isName: Boolean(el.closest('#ov-title')),
      size: parseFloat(style.fontSize), bold: Number(style.fontWeight) >= 700, opacity, color: el.namespaceURI.includes('svg') ? style.fill : style.webkitTextFillColor || style.color,
      painted: style.backgroundClip.includes('text') || style.webkitBackgroundClip?.includes('text'),
      rects: visible.map((r) => [r.left, r.top + scrollY, r.width, r.height]), gone: visible.length === 0,
      cut: inside.some((box) => rects.some((r) => r.left < box.left - 2 || r.right > box.right + 2 || r.top < box.top - r.height * 0.3 || r.bottom > box.bottom + r.height * 0.3)),
      outside: rects.some((r) => r.left < -1 || r.right > innerWidth + 1),
      covered: rects.some((r) => {
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return top && top !== el && !top.contains(el) && !el.contains(top) && !top.closest('.ov-press,.ov-foil,.ov-foil-btn,label') && !el.closest('label');
      }),
    });
  }
  const links = [...document.querySelectorAll('#ov-page a[href]')].filter(inSight).map((a) => decodeURIComponent(a.getAttribute('href')));
  const images = [...document.querySelectorAll('#ov-page img')].filter(inSight).map((img) => img.getAttribute('src'));
  const targets = [...document.querySelectorAll('#ov-root a[href],#ov-root summary,#ov-root button')].filter(shown)
    .map((el) => { const r = el.getBoundingClientRect(); return { where: nameOf(el), text: el.textContent.trim(), width: r.width, height: r.height }; });
  const names = document.querySelector('ov-names')?.getBoundingClientRect();
  // What lies at the middle of a photo leaves out a photo that a clip-path has cut away there.
  const photos = [...document.querySelectorAll('ov-photo img,ov-gallery img')].filter(inSight);
  photos.forEach((img) => img.style.setProperty('pointer-events', 'auto', 'important'));
  const cutPhotos = photos.filter((img) => {
    const r = img.getBoundingClientRect();
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    return x > 0 && x < innerWidth && y > 0 && y < innerHeight && !document.elementsFromPoint(x, y).includes(img);
  }).map((img) => ({ where: nameOf(img) }));
  return {
    texts, links, images, targets, cutPhotos, height: document.documentElement.scrollHeight, width: document.documentElement.scrollWidth,
    names: names && { x: names.left + names.width / 2, y: names.top + scrollY + names.height / 2 },
    there: ['#ov-count', '#ov-scratch', '#ov-form'].filter((selector) => { const el = document.querySelector(selector); return el && inSight(el); }),
  };
}

/** Runs in the page. For each text the contrast of its colour against what really lies behind it. */
async function measureContrast({ withText, without, texts }) {
  const load = async (data) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${data}`;
    await picture.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: picture.width, height: picture.height });
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    pen.drawImage(picture, 0, 0);
    return { width: canvas.width, height: canvas.height, pen };
  };
  const [full, bare] = [await load(withText), await load(without)];
  const swatch = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (color) => { swatch.clearRect(0, 0, 1, 1); swatch.fillStyle = color; swatch.fillRect(0, 0, 1, 1); const [r, g, b, a] = swatch.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const light = ([r, g, b]) => [r, g, b].map((c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const hex = (c) => `#${c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
  return texts.map(({ rects, color, opacity, painted }) => {
    const [r, g, b, a] = rgba(color);
    const alpha = a * opacity;
    const found = [];
    let drawn = false;
    let looked = false;
    for (const [x, y, w, h] of rects) {
      const [left, top] = [Math.max(0, Math.floor(x)), Math.max(0, Math.floor(y))];
      const [width, height] = [Math.min(bare.width - left, Math.ceil(w)), Math.min(bare.height - top, Math.ceil(h))];
      if (width < 1 || height < 1) continue;
      looked = true;
      const behind = bare.pen.getImageData(left, top, width, height).data;
      const front = full.pen.getImageData(left, top, width, height).data;
      const change = (i) => Math.abs(front[i] - behind[i]) + Math.abs(front[i + 1] - behind[i + 1]) + Math.abs(front[i + 2] - behind[i + 2]);
      for (let i = 0; i < behind.length && !drawn; i += 4) drawn = change(i) > 12;
      const step = 4 * Math.max(1, Math.floor((width * height) / 900));
      for (let i = 0; i < behind.length; i += step) {
        const under = [behind[i], behind[i + 1], behind[i + 2]];
        if (painted) {
          const over = [front[i], front[i + 1], front[i + 2]];
          if (change(i) > 60) found.push([contrast(over, under), over, under]);
        } else {
          const over = [r, g, b].map((c, k) => c * alpha + under[k] * (1 - alpha));
          found.push([contrast(over, under), over, under]);
        }
      }
    }
    // The same picture with and without the text: something cuts it away or lies over it.
    if (looked && !drawn) return { unseen: true };
    if (!found.length) return null;
    found.sort((p, q) => p[0] - q[0]);
    // A speck of glitter behind a letter is no harm; a tenth of the text is.
    const [ratio, over, under] = found[Math.floor(found.length * (painted ? 0.4 : 0.1))];
    return { ratio, color: hex(over), behind: hex(under) };
  });
}

/** What the page says once everything has come into view. */
async function read(page) {
  await page.evaluate(() => document.querySelectorAll('.ov-rise').forEach((el) => el.classList.add('is-in')));
  await page.waitForTimeout(120);
  // Movements are judged by where they end. One that follows the scrolling, or never ends, is judged without it.
  await page.evaluate(() => document.getAnimations().forEach((animation) => {
    const ends = animation.timeline instanceof DocumentTimeline && Number.isFinite(animation.effect?.getComputedTiming().endTime);
    if (ends) animation.finish(); else animation.cancel();
  }));
  return page.evaluate(readPage);
}

const HIDE_TEXT = `*,*::before,*::after,*::placeholder{color:transparent!important;-webkit-text-fill-color:transparent!important;text-decoration-color:transparent!important;caret-color:transparent!important}
svg text,svg tspan{fill:transparent!important}[data-painted]{background-image:none!important}`;

/** The markers that cannot be found among the words, links and pictures of a page. */
export function missingMarkers(seen, wanted) {
  const words = seen.texts.filter((text) => !text.gone).map((text) => text.text.toLowerCase()).join('\n');
  const all = `${words}\n${[...seen.links, ...seen.images].join('\n').toLowerCase()}`;
  const there = (find) => find.toLowerCase().split('|').some((word) => all.includes(word) || all.includes(word.replace(/ /g, '+')));
  return wanted.filter(({ find, selector }) => (selector ? !seen.there.includes(selector) : !find.every(there)));
}

/** The same layout with nothing left but <ov-rest>. Which details it shows depends on the host, so it has to work for all. */
const onlyRest = ({ layout, ...template }) => ({
  ...template, layout: { ...layout, html: layout.html.replace(/\{\{(?!\s*(?:[#/!]|else\b))[^{}]*\}\}/g, '').replace(/<\/?ov-(?!rest\b)[^>]*>/g, '') },
});
const isPlainMark = ({ find }) => find?.every((word) => /^zq|^photo_/i.test(word));
const namesOf = (lost) => [...new Set(lost.map(({ field, label }) => `${label} (${field})`))].join(', ');

async function checkMarkers(template, { page, open, stage }) {
  const out = [];
  const custom = template.kind === 'custom';
  const show = (shown, details, lang = 'en') => open(pageOf(shown, details, { base: stage.base, lang }));
  const found = async (wanted) => missingMarkers(await read(page), wanted);
  const lostIn = (where, lost) => {
    if (!lost.length) return;
    out.push(problem(`${where}, the page does not show: ${namesOf(lost)}.`, custom
      ? 'Nothing a host fills in may get lost. Show it with its slot or component, or let <ov-rest> show it and check that no CSS hides or cuts it off. To leave it out on purpose, add it to hides with a reason.'
      : 'To leave it out on purpose, add it to hides with a reason. Otherwise this is a fault of the engine: please report it.'));
  };
  const usualView = async () => { await page.setViewportSize(PHONE); await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' }); };

  for (const [i, category] of categoriesOf(template).entries()) {
    const lost = [];
    const sets = markersFor(template, category);
    for (const { details, wanted } of sets) {
      await show(template, details);
      lost.push(...await found(wanted));
    }
    lostIn(`For ${category}`, lost);
    if (!custom || lost.length || i) continue;

    const [{ details, wanted }] = sets;
    await show(template, details);
    for (const { name, width, height, ...media } of OTHER_VIEWS) {
      await page.setViewportSize({ width, height });
      await page.emulateMedia(media);
      lostIn(name, await found(wanted));
    }
    await usualView();
    await show(template, details, 'hi');
    lostIn('In Hindi', await found(wanted.filter(isPlainMark)));
    await show(onlyRest(template), details);
    const unseen = await found(wanted);
    if (unseen.length) out.push(problem(`<ov-rest> does not show what is left to it: ${namesOf(unseen)}.`, 'It shows whatever your layout has no place for, and that differs from host to host. Put it where nothing hides or cuts it, and do not hide its parts.'));
  }
  return out;
}

/** A file can begin like a WebP picture and still be broken. */
async function checkPictures({ template, pictures }, { page }) {
  const used = new Set(list(template.art?.layers).map((layer) => layer?.src));
  const out = [];
  for (const { name, src, bytes, width, height } of pictures.filter((picture) => used.has(picture.src))) {
    const size = await page.evaluate(async (data) => {
      const picture = new Image();
      picture.src = `data:image/webp;base64,${data}`;
      return picture.decode().then(() => [picture.naturalWidth, picture.naturalHeight], () => null);
    }, bytes.toString('base64'));
    if (!size || size[0] !== width || size[1] !== height) out.push(problem(`art/${name} cannot be shown.`, 'The file is damaged. Save it as WebP again.'));
  }
  return out;
}

/** The same message for many texts becomes one, with a few examples. */
function grouped(found, say, fix) {
  if (!found.length) return [];
  const places = [...new Map(found.map((item) => [item.where, item])).values()];
  return [problem(say(places.slice(0, 5), places.length), fix)];
}
const several = (items, more, describe) => `${items.map(describe).join('; ')}${more > items.length ? `; and ${more - items.length} more` : ''}`;

async function checkCase({ title, details, lang }, template, { page, open, stage }) {
  const out = [];
  const errors = [];
  const listen = (error) => errors.push(error.message);
  page.on('pageerror', listen);
  await page.setViewportSize(PHONE);
  await open(pageOf(template, details, { base: stage.base, lang }));
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ ...PHONE, height: Math.min(height, TALLEST) });
  const seen = await read(page);
  const texts = seen.texts.filter((text) => !text.skip);
  const say = (message) => `${title}: ${message}`;

  if (errors.length) out.push(problem(say(`the page reports an error: ${errors[0]}`)));
  if (height > TALLEST) out.push(problem(say(`the page is ${height} units tall.`), 'Something grows without end. Check heights in vh and percent.'));
  out.push(...grouped(texts.filter((text) => text.outside), (few, all) => say(`text runs out of the page: ${several(few, all, (t) => `${quoted(t.text)} in ${t.where}`)}.`), 'Give the element less width or padding, and let long words break with overflow-wrap: anywhere.'));
  out.push(...grouped(texts.filter((text) => text.cut && !text.outside), (few, all) => say(`text is cut off: ${several(few, all, (t) => `${quoted(t.text)} in ${t.where}`)}.`), 'Use min-height instead of height, and no overflow: hidden around text.'));
  out.push(...grouped(texts.filter((text) => text.covered && !text.outside), (few, all) => say(`something lies over the text: ${several(few, all, (t) => `${quoted(t.text)} in ${t.where}`)}.`), 'Move one of the two, or give long texts more room.'));

  out.push(...grouped(texts.filter((text) => text.broken), (few, all) => say(`a word is broken in two: ${several(few, all, (t) => `${quoted(t.broken)} in ${t.where}`)}.`), 'Make the type smaller, with clamp(), or give the element more width.'));

  out.push(...grouped(seen.cutPhotos, (few, all) => say(`a photo is cut away: ${several(few, all, (photo) => photo.where)}.`), 'Look for a clip-path, and for a box around it that is too small.'));

  const own = texts.filter((text) => text.inLayout && !text.inComponent);
  out.push(...grouped(own.filter((text) => text.size < 12), (few, all) => say(`text is smaller than 12 px: ${several(few, all, (t) => `${quoted(t.text)} in ${t.where}, ${t.size.toFixed(1)} px`)}.`), 'Guests read this on a phone, and many are older. Use 14 px or more for anything that matters.'));
  out.push(...grouped(seen.targets.filter((target) => target.width < 44 || target.height < 44), (few, all) => say(`too small to tap: ${several(few, all, (t) => `${quoted(t.text || t.where)} is ${Math.round(t.width)} x ${Math.round(t.height)}`)}.`), 'Make everything that can be tapped at least 44 x 44.'));

  const readable = texts.filter((text) => text.rects.length);
  const withText = (await page.screenshot({ type: 'png' })).toString('base64');
  await page.evaluate(() => document.querySelectorAll('#ov-page *').forEach((el) => { if (getComputedStyle(el).backgroundClip.includes('text')) el.dataset.painted = ''; }));
  await page.addStyleTag({ content: HIDE_TEXT });
  await page.waitForTimeout(80);
  const without = (await page.screenshot({ type: 'png' })).toString('base64');
  const measured = await page.evaluate(measureContrast, { withText, without, texts: readable });
  const looked = readable.map((text, i) => ({ ...text, ...measured[i] }));
  out.push(...grouped(looked.filter((text) => text.unseen && !text.covered && !text.cut && !text.outside), (few, all) => say(`text cannot be seen: ${several(few, all, (t) => `${quoted(t.text)} in ${t.where}`)}.`), 'Something cuts it away or lies over it: look for clip-path, mask, filter and z-index.'));
  const pale = looked.map((text) => ({ ...text, needs: text.size >= 24 || (text.size >= 18.6 && text.bold) ? 3 : 4.5 })).filter((text) => text.ratio && text.ratio < text.needs - 0.05);
  out.push(...grouped(pale, (few, all) => say(`hard to read: ${several(few, all, (t) => `${quoted(t.text)} in ${t.where} has a contrast of ${t.ratio.toFixed(1)} to 1 and needs ${t.needs} (${t.color} on ${t.behind})`)}.`),
    'Make the text darker or lighter, or calm what lies behind it. On a component set --card-ink, --card-text or --on-fill.'));
  page.off('pageerror', listen);
  return out;
}

async function checkSmallPhone({ title, details, lang }, template, { page, open, stage }) {
  await page.setViewportSize({ ...PHONE, width: SMALL });
  await open(pageOf(template, details, { base: stage.base, lang }));
  const { texts } = await read(page);
  return grouped(texts.filter((text) => !text.skip && (text.outside || text.cut || text.broken)), (few, all) => `${title}, on a phone ${SMALL} px wide: text does not fit: ${several(few, all, (t) => `${quoted(t.broken ?? t.text)} in ${t.where}`)}.`, 'Use widths in percent and clamp() for large type.');
}

/** The app writes the names onto the poster at nameBox, so the layout must have them in the same place. */
async function checkNames({ details, lang }, template, { page, open, stage }) {
  await page.setViewportSize(PHONE);
  await open(pageOf(template, details, { base: stage.base, lang }));
  const { names } = await read(page);
  if (!names) return [];
  const [x, y] = [(names.x / 390) * 100, (names.y / 560) * 100];
  if (Math.abs(x - template.nameBox.x) <= 3 && Math.abs(y - template.nameBox.y) <= 3) return [];
  if (y > 80) return [problem('The names come too late.', 'The first 560 units of the page are its picture in the gallery. Put the names there.')];
  return [problem('The names stand in another place than nameBox says.', `The app writes the names onto the picture there. Set nameBox to "x": ${Math.round(x)}, "y": ${Math.round(y)}, or move <ov-names>.`)];
}

/** checkLook(folder) -> [{ level, message, fix }]. Opens the page about fifteen times. */
export async function checkLook(folder) {
  const { template } = folder;
  const stage = makeStage(folder);
  try {
    return await withPage({ ...PHONE, reducedMotion: 'reduce' }, async (page, open) => {
      const tools = { page, open, stage };
      const cases = casesOf(template);
      const out = await checkPictures(folder, tools);
      if (out.length) return out;
      out.push(...await checkMarkers(template, tools));
      for (const key of ['usual', 'long', 'hindi', 'full']) out.push(...await checkCase(cases[key], template, tools));
      out.push(...await checkSmallPhone(cases.long, template, tools));
      if (template.kind === 'custom') out.push(...await checkNames(cases.usual, template, tools));
      return out;
    });
  } finally {
    stage.remove();
  }
}
