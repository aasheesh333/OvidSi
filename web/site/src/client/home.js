// The home page: choosing a sample, the living phone on wide screens, and the names a visitor types.

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wide = matchMedia('(min-width: 900px)');

/** Sets names as large as the design allows: never wider than its box, never higher. */
function fit(box) {
  const stage = box.closest('.stage');
  const unit = stage.clientWidth / 390;
  if (!unit) return;
  const size = (share) => { box.style.fontSize = `calc(${(box.dataset.size * share).toFixed(1)} * 100cqw / 390)`; };
  size(1);
  const widest = Math.max(...[...box.querySelectorAll('b')].map((line) => {
    const range = document.createRange();
    range.selectNodeContents(line);
    return range.getBoundingClientRect().width;
  }));
  const room = Math.min(box.clientWidth / widest, ((Number(box.dataset.height) / 100) * 560 * unit) / box.clientHeight);
  if (room < 1) size(room);
}

// Choosing a sample
const light = [...document.querySelectorAll('.light img')];
const stages = [...document.querySelectorAll('#screen .stage')];
const inputs = [...document.querySelectorAll('#picker input')];
let chosen = 0;

async function choose(index) {
  chosen = index;
  const { value, dataset } = inputs[index];
  const stage = stages[index];
  stage.hidden = false;
  phone.hide();
  const name = document.createElement('strong');
  name.textContent = dataset.name;
  $('now').replaceChildren(name, dataset.for);
  $('open').href = `/samples/${value}`;
  light.forEach((img, i) => img.classList.toggle('is-on', i === index));
  await Promise.allSettled([...stage.querySelectorAll('img')].map((img) => { img.loading = 'eager'; return img.decode(); }));
  if (chosen !== index) return;
  void stage.offsetWidth;
  stages.forEach((other) => other.classList.toggle('is-on', other === stage));
  phone.show(value);
}
inputs.forEach((input, i) => input.addEventListener('change', () => choose(i)));

// On a wide screen the phone holds the invitation itself. The page is put in with srcdoc, so it keeps our security policy.
const phone = {
  frame: null,
  hide() { this.frame?.remove(); this.frame = null; },
  /** The invitation is laid out 390 wide, like on a phone, and scaled to the screen it stands in. */
  fit() {
    if (!this.frame) return;
    const screen = $('screen');
    const scale = screen.clientWidth / 390;
    Object.assign(this.frame.style, { width: '390px', height: `${screen.clientHeight / scale}px`, transform: `scale(${scale})`, transformOrigin: '0 0' });
  },
  async show(key) {
    const screen = $('screen');
    if (!wide.matches || navigator.connection?.saveData) return;
    const html = await fetch(`/samples/${key}`).then((answer) => (answer.ok ? answer.text() : ''), () => '');
    if (!html || inputs[chosen].value !== key || !wide.matches) return;
    this.hide();
    const frame = document.createElement('iframe');
    this.frame = frame;
    Object.assign(frame, { title: `Sample invitation: ${inputs[chosen].dataset.name}`, srcdoc: html });
    this.fit();
    frame.addEventListener('load', () => {
      const page = frame.contentWindow.OvidSi;
      if (!page || this.frame !== frame) return;
      // Its own scroll bar would cut into the round corners of the phone.
      frame.contentDocument.documentElement.style.scrollbarWidth = 'none';
      frame.classList.add('is-on');
      setTimeout(() => { if (this.frame === frame) page.open(); }, calm.matches ? 0 : 1100);
    });
    screen.append(frame);
  },
};
wide.addEventListener('change', () => (wide.matches ? phone.show(inputs[chosen].value) : phone.hide()));
new ResizeObserver(() => phone.fit()).observe($('screen'));
addEventListener('load', () => setTimeout(() => phone.show(inputs[chosen].value), 300));

// The names a visitor types
const form = $('try');
const boxes = [...document.querySelectorAll('#wall .names')];
const plain = (text) => text.normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function write() {
  const names = [form.elements.one.value.trim() || form.elements.one.defaultValue, form.elements.two.value.trim() || form.elements.two.defaultValue];
  for (const box of boxes) {
    box.replaceChildren(...names.flatMap((name, i) => {
      const line = document.createElement('b');
      line.textContent = name;
      const and = document.createElement('i');
      and.textContent = '&';
      return i ? [and, line] : [line];
    }));
    fit(box);
  }
  $('address').textContent = `${names.map(plain).filter(Boolean).join('-').slice(0, 40).replace(/-$/, '') || 'your-names'}.ovidsi.com`;
}
form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('input', write);
document.fonts.ready.then(write);
document.fonts.addEventListener?.('loadingdone', () => boxes.forEach(fit));
