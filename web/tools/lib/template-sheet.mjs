// One picture that shows a template in every state that matters.
import { writeFileSync } from 'node:fs';
import { withPage } from './browser.mjs';
import { casesOf } from './template-cases.mjs';
import { makeStage, pageOf } from './template-stage.mjs';

const PHONE = { width: 390, height: 844 };
const POSTER = { width: 390, height: 560 };
const TALLEST = 15000;
/** A long page is cut into columns of this height, so that the sheet can be read. */
const COLUMN = 1500;
const ROW = [['poster', 'In the gallery'], ['closed', 'Closed'], ['open', 'Just opened'], ['long', 'Very long names'], ['hindi', 'In Hindi'], ['empty', 'Almost nothing filled in']];

const decoded = (page) => page.evaluate(() => Promise.allSettled([...document.images].filter((img) => img.loading !== 'lazy').map((img) => img.decode())));

async function takePictures(template, stage, { page, open }) {
  const cases = casesOf(template);
  const show = (key, options) => open(pageOf(template, cases[key].details, { base: stage.base, lang: cases[key].lang, ...options }));
  const shoot = async () => { await decoded(page); return (await page.screenshot({ type: 'png' })).toString('base64'); };
  const rest = async (ms) => { await page.evaluate(() => document.querySelectorAll('.ov-rise').forEach((el) => el.classList.add('is-in'))); await page.waitForTimeout(ms); };
  const whole = async () => {
    await page.setViewportSize({ ...PHONE, height: Math.min(TALLEST, await page.evaluate(() => document.documentElement.scrollHeight)) });
    await rest(300);
    return shoot();
  };
  const first = async (key) => { await page.setViewportSize(PHONE); await show(key); await rest(300); return shoot(); };

  const shots = {};
  await page.setViewportSize(POSTER);
  await open(pageOf(template, {}, { base: stage.base, mode: 'poster', open: false }));
  shots.poster = await shoot();
  await page.setViewportSize(PHONE);
  await show('usual', { open: false });
  await page.waitForTimeout(300);
  shots.closed = await shoot();
  shots.open = await first('usual');
  shots.usual = await whole();
  shots.long = await first('long');
  shots.hindi = await first('hindi');
  shots.hindiWhole = await whole();
  shots.empty = await first('empty');
  await first('full');
  shots.full = await whole();
  return shots;
}

const sheetHtml = (name, shots) => `<!doctype html><meta charset="utf-8"><style>
body{margin:0;padding:36px;background:#E9E6E1;color:#2A2622;font:600 22px/1.3 system-ui,sans-serif;width:max-content}h1{margin:0 0 26px;font-size:34px}
.row{display:flex;gap:30px;align-items:flex-start;margin-bottom:40px}figure{margin:0}figcaption{margin-bottom:10px}
img{display:block;width:390px}.part{width:390px;overflow:hidden;background-repeat:no-repeat}.parts{display:flex;gap:12px}img,.part{border-radius:10px;box-shadow:0 2px 14px #0003}</style>
<h1></h1><div class="row" id="first"></div><div id="tall"></div>
<script>
const shots=${JSON.stringify(shots)},row=${JSON.stringify(ROW)},column=${COLUMN};
document.querySelector('h1').textContent=${JSON.stringify(name).replace(/</g, '\\u003c')};
const url=(key)=>'data:image/png;base64,'+shots[key];
const figure=(label,inside)=>{const f=document.createElement('figure'),c=document.createElement('figcaption');c.textContent=label;f.append(c,inside);return f};
const picture=async(key)=>{const i=new Image();i.src=url(key);await i.decode();return i};
window.ready=(async()=>{
  for(const [key,label] of row)first.append(figure(label,await picture(key)));
  for(const [key,label] of [['usual','Full page'],['full','Every field full'],['hindiWhole','Full page in Hindi']]){
    const i=await picture(key),parts=document.createElement('div');parts.className='parts';
    for(let y=0;y<i.naturalHeight;y+=column){const p=document.createElement('div');p.className='part';p.style.height=Math.min(column,i.naturalHeight-y)+'px';p.style.backgroundImage='url('+i.src+')';p.style.backgroundPosition='0 -'+y+'px';parts.append(p)}
    const line=document.createElement('div');line.className='row';line.append(figure(label,parts));tall.append(line);
  }
})();</script>`;

/** Draws the sheet and writes it as a PNG. */
export async function makeSheet(folder, out) {
  const { template } = folder;
  const stage = makeStage(folder);
  try {
    await withPage({ ...PHONE, reducedMotion: 'reduce' }, async (page, open) => {
      const shots = await takePictures(template, stage, { page, open });
      await page.setViewportSize({ width: 2600, height: 1000 });
      await open(sheetHtml(`${template.name} (${template.id})`, shots));
      await page.evaluate(() => window.ready);
      const size = await page.evaluate(() => { const r = document.body.getBoundingClientRect(); return { width: Math.ceil(r.width), height: Math.ceil(r.height) }; });
      await page.setViewportSize(size);
      writeFileSync(out, await page.screenshot({ type: 'png' }));
    });
  } finally {
    stage.remove();
  }
  return out;
}

/** The picture for the gallery: 780 x 1120, WebP, about 90 KB. */
export async function makePoster(folder) {
  const stage = makeStage(folder);
  try {
    return await withPage({ ...POSTER, scale: 2, reducedMotion: 'reduce' }, async (page, open) => {
      await open(pageOf(folder.template, {}, { base: stage.base, mode: 'poster', open: false }));
      await decoded(page);
      const shot = (await page.screenshot({ type: 'png' })).toString('base64');
      const webp = await page.evaluate(async ({ shot, limit }) => {
        const picture = new Image();
        picture.src = `data:image/png;base64,${shot}`;
        await picture.decode();
        const canvas = Object.assign(document.createElement('canvas'), { width: 780, height: 1120 });
        canvas.getContext('2d').drawImage(picture, 0, 0);
        let quality = 0.86;
        let data = canvas.toDataURL('image/webp', quality);
        while (data.length * 0.75 > limit && quality > 0.5) data = canvas.toDataURL('image/webp', quality -= 0.06);
        return data.split(',')[1];
      }, { shot, limit: 92_000 });
      return Buffer.from(webp, 'base64');
    });
  } finally {
    stage.remove();
  }
}
