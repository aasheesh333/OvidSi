// Contrast of text as it is really painted: over art, blurred backdrops and translucent cards no palette check can see.

/** What is on the screen: text, its colour and where it stands. Runs in the page. */
function visibleTexts() {
  const shown = (el) => {
    let opacity = 1;
    for (let at = el; at; at = at.parentElement) {
      const style = getComputedStyle(at);
      if (style.display === 'none' || style.visibility === 'hidden') return 0;
      opacity *= Number(style.opacity);
    }
    return opacity;
  };
  return [...document.body.querySelectorAll('*')].flatMap((el) => {
    if (el.closest('script,style,noscript,.ov-vh,.ov-scratch:not(.is-clear) .ov-scratch-under')) return [];
    const opacity = shown(el);
    if (opacity < 0.05) return [];
    const typed = el.matches('input:not([type=radio]),textarea');
    const nodes = [...el.childNodes].filter((node) => node.nodeType === 3 && node.textContent.trim());
    if (!typed && !nodes.length) return [];
    const boxes = typed ? [el.getBoundingClientRect()] : nodes.flatMap((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return [...range.getClientRects()];
    });
    const [r, g, b, a = 1] = getComputedStyle(el, typed ? '::placeholder' : null).color.match(/[\d.]+/g).map(Number);
    return [{
      text: (typed ? el.placeholder : nodes.map((node) => node.textContent.trim()).join(' ')).slice(0, 48),
      place: String(el.className || `${el.parentElement.className} ${el.tagName.toLowerCase()}`),
      colour: [r, g, b], opacity: a * opacity, boxes: boxes.map(({ left, top, right, bottom }) => [left, top, right, bottom]),
    }];
  });
}

/** Compares the screen with and without its letters. The pixels around each letter are its background. Runs in the page. */
async function compare({ texts, withLetters, without }) {
  const pixels = async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    pen.drawImage(image, 0, 0);
    return pen.getImageData(0, 0, image.width, image.height);
  };
  const [lettered, bare] = [await pixels(withLetters), await pixels(without)];
  const { width, height, data } = bare;
  const scale = width / innerWidth;
  const reach = Math.round(scale * 1.5);
  const linear = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  const light = (rgb) => 0.2126 * linear(rgb[0]) + 0.7152 * linear(rgb[1]) + 0.0722 * linear(rgb[2]);
  const isLetter = (i) => [0, 1, 2].reduce((sum, k) => sum + Math.abs(lettered.data[i + k] - data[i + k]), 0) > 40;

  return texts.map(({ text, place, colour, opacity, boxes }) => {
    const around = new Set();
    for (const [left, top, right, bottom] of boxes) {
      for (let y = Math.max(reach, Math.floor(top * scale)); y < Math.min(height - reach, bottom * scale); y += 1) {
        for (let x = Math.max(reach, Math.floor(left * scale)); x < Math.min(width - reach, right * scale); x += 1) {
          if (!isLetter((y * width + x) * 4)) continue;
          for (let dy = -reach; dy <= reach; dy += 1) for (let dx = -reach; dx <= reach; dx += 1) around.add((y + dy) * width + x + dx);
        }
      }
    }
    if (around.size < 24) return null;
    const ratios = [...around].map((at) => {
      const behind = [0, 1, 2].map((k) => data[at * 4 + k]);
      const [a, b] = [light(behind), light(colour.map((c, k) => behind[k] + (c - behind[k]) * opacity))].sort((m, n) => n - m);
      return (a + 0.05) / (b + 0.05);
    }).sort((m, n) => m - n);
    return { text, place, ratio: ratios[Math.floor(ratios.length * 0.03)] };
  }).filter(Boolean);
}

const NO_LETTERS = '*,::placeholder{-webkit-text-fill-color:transparent!important;text-decoration-color:transparent!important}';
const AT_REST = '#ov-ambient,.ov-float,.ov-veil{display:none!important}';

/**
 * textContrast(page, { whole }) -> [{ text, place, ratio }], the weakest first. page is a Playwright page with reduced
 * motion. ratio is the contrast that 97 of 100 pixels around the letters reach. whole also scrolls to the end.
 */
export async function textContrast(page, { whole = false } = {}) {
  await page.addStyleTag({ content: AT_REST });
  const weakest = new Map();
  const end = whole ? await page.evaluate(() => document.documentElement.scrollHeight) : 1;
  for (let y = 0; y < end; y += Math.round(page.viewportSize().height * 0.6)) {
    if (y) await page.evaluate((to) => { window.scrollTo(0, to); document.querySelectorAll('.ov-rise').forEach((el) => el.classList.add('is-in')); }, y);
    await page.waitForTimeout(150);
    const texts = await page.evaluate(visibleTexts);
    const withLetters = (await page.screenshot()).toString('base64');
    const hiding = await page.addStyleTag({ content: NO_LETTERS });
    const without = (await page.screenshot()).toString('base64');
    await hiding.evaluate((style) => style.remove());
    for (const found of await page.evaluate(compare, { texts, withLetters, without })) {
      // Running digits change between the two pictures, so they count by their place.
      const key = /^\d\d$/.test(found.text) ? found.place : `${found.place} ${found.text}`;
      if (!(weakest.get(key)?.ratio <= found.ratio)) weakest.set(key, found);
    }
  }
  return [...weakest.values()].sort((a, b) => a.ratio - b.ratio);
}
