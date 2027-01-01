// The script of a guest page, kept as text because it is placed inside the document. The build minifies it.
// It reads window.OV (see page/render.js). Inside the text: no backticks and no template placeholders.

export const RUNTIME_JS = String.raw`
(function (C) {
  'use strict';
  const doc = document, root = doc.documentElement, win = window;
  const $ = (id) => doc.getElementById(id);
  const all = (selector, from) => Array.from((from || doc).querySelectorAll(selector));
  const calm = win.matchMedia('(prefers-reduced-motion: reduce)');
  const SPRING = 'cubic-bezier(.3,1.45,.5,1)', GLIDE = 'cubic-bezier(.22,1,.36,1)';
  let alive = true;
  if (win.OvidSi && win.OvidSi.dispose) win.OvidSi.dispose();
  root.classList.add('is-js');

  function tell(type, more) {
    if (C.mode !== 'preview') return;
    const message = JSON.stringify(Object.assign({ type: type }, more));
    if (win.OvidSiHost && win.OvidSiHost.postMessage) win.OvidSiHost.postMessage(message);
    else if (win.parent !== win) win.parent.postMessage(message, '*');
  }

  // Entrance
  const reveal = $('ov-reveal'), page = $('ov-page');
  let timer = 0, lit = false, opened = false;

  function lightAmbient() {
    if (lit || !C.ambient || !$('ov-ambient')) return;
    lit = true;
    try {
      C.ambient($('ov-ambient'), C.palette, calm.matches, (frame) => (alive ? win.requestAnimationFrame(frame) : 0));
    } catch (e) { /* only an ornament */ }
  }

  // On a screen shorter than the picture, such as a phone on its side, the page starts with the names in the middle
  function namesInView() {
    const box = doc.querySelector('.ov-names');
    if (!box || box.offsetTop + box.firstElementChild.offsetHeight / 2 < win.innerHeight - 16) return 0;
    const lag = calm.matches ? 0 : parseFloat(getComputedStyle(box).getPropertyValue('--k')) || 0;
    return Math.max(0, (box.offsetTop - win.innerHeight / 2) / (1 - lag));
  }

  function close() {
    clearTimeout(timer);
    opened = false;
    win.scrollTo(0, namesInView());
    reveal.classList.remove('is-open', 'is-done', 'is-instant');
    root.classList.add('is-closed', 'is-locked');
    page.inert = true;
  }

  function open() {
    if (opened) return;
    opened = true;
    page.inert = false;
    const wait = calm.matches ? 0 : C.openMs;
    void root.offsetWidth;
    root.classList.remove('is-closed');
    reveal.classList.add(calm.matches ? 'is-instant' : 'is-open');
    tell('opened', { openMs: wait });
    setTimeout(lightAmbient, wait * 0.6);
    timer = setTimeout(() => {
      reveal.classList.add('is-done');
      root.classList.remove('is-locked');
      watchRises();
      const title = $('ov-title');
      if (title) title.focus({ preventScroll: true });
    }, wait);
  }

  function skip() {
    opened = true;
    reveal.classList.add('is-instant', 'is-done');
    lightAmbient();
    watchRises();
  }

  reveal.addEventListener('click', open);

  // Cards rise as they come into view
  let seen = null;
  function watchRises() {
    if (seen) return;
    const rises = all('.ov-rise');
    if (!win.IntersectionObserver) { rises.forEach((el) => el.classList.add('is-in')); return; }
    seen = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      seen.unobserve(entry.target);
    }), { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
    rises.forEach((el) => seen.observe(el));
  }

  // Scrolling: parallax where the browser has no scroll timelines, the reply button, messages to the app
  const float = $('ov-float'), rsvp = $('ov-rsvp');
  const lags = win.CSS && CSS.supports('animation-timeline: scroll()') ? [] : all('.ov-lag').map((el) => [el, parseFloat(getComputedStyle(el).getPropertyValue('--k')) || 0]);
  const hero = doc.querySelector('.ov-hero');
  let queued = false, answered = false;
  function onFrame() {
    queued = false;
    const y = win.scrollY, height = hero ? hero.offsetHeight : win.innerHeight, near = y < height;
    root.classList.toggle('is-away', !near);
    if (near && !calm.matches) lags.forEach((pair) => { pair[0].style.transform = 'translate3d(0,' + (y * pair[1]).toFixed(1) + 'px,0)'; });
    if (float) {
      const box = rsvp.getBoundingClientRect();
      float.classList.toggle('is-on', !answered && y > height * 0.9 && (box.top > win.innerHeight * 0.8 || box.bottom < 0) && y + win.innerHeight < root.scrollHeight - 220);
    }
    tell('scrolled', { y: Math.round(y) });
  }
  const onScroll = () => { if (!queued && alive) { queued = true; win.requestAnimationFrame(onFrame); } };
  win.addEventListener('scroll', onScroll, { passive: true });
  const onResize = () => {
    if (win.innerWidth !== measuredAt) fitText();
    if (root.classList.contains('is-closed')) win.scrollTo(0, namesInView());
    onScroll();
  };
  win.addEventListener('resize', onResize, { passive: true });
  if (float) float.addEventListener('click', (event) => {
    event.preventDefault();
    rsvp.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
    const heading = rsvp.querySelector('h2');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  });

  // A name never leaves its box, even when a phone replaces the font
  function holdNames() {
    const name = $('ov-title');
    if (!name) return;
    name.style.fontSize = '';
    const space = name.getBoundingClientRect().width;
    let size = parseFloat(getComputedStyle(name).fontSize);
    for (let i = 0; i < 3; i += 1) {
      const widest = Math.max.apply(null, all('span', name).map((line) => { const r = doc.createRange(); r.selectNodeContents(line); return r.getBoundingClientRect().width; }));
      if (widest <= space * 1.04) return;
      size *= space / widest;
      name.style.fontSize = size.toFixed(1) + 'px';
    }
  }

  // Large letters, by the phone's own text size or by zooming in, get the roomier layout. --tz is that text size.
  let measuredAt = 0;
  function fitText() {
    measuredAt = win.innerWidth;
    const probe = doc.createElement('span');
    probe.className = 'ov-probe';
    probe.textContent = '0';
    doc.body.append(probe);
    const zoom = probe.offsetHeight / 100 || 1;
    probe.remove();
    root.style.setProperty('--tz', zoom);
    root.classList.toggle('is-large', page.clientWidth < 286 * zoom);
    holdNames();
  }
  fitText();
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(holdNames);

  // Countdown
  const count = $('ov-count');
  let ticker = 0;
  function tick() {
    const now = Date.now();
    if (now >= C.start) {
      clearInterval(ticker);
      const note = doc.createElement('p');
      note.className = 'ov-card ov-h ov-count-done';
      note.textContent = now < C.dayEnd ? C.t.today : C.t.past;
      count.replaceChildren(note);
      count.removeAttribute('role');
      count.removeAttribute('aria-label');
      return;
    }
    const left = Math.floor((C.start - now) / 1000);
    [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60].forEach((value, i) => {
      const digit = all('b', count)[i], text = String(value).padStart(2, '0');
      if (digit.textContent === text) return;
      digit.textContent = text;
      if (!calm.matches && digit.animate) digit.animate([{ opacity: 0.2, transform: 'translateY(.3em)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: GLIDE });
    });
  }
  if (count && C.start) {
    tick();
    const run = (on) => { clearInterval(ticker); if (on && alive && Date.now() < C.start) { tick(); ticker = setInterval(tick, 1000); } };
    if (win.IntersectionObserver) new IntersectionObserver((entries) => run(entries[entries.length - 1].isIntersecting)).observe(count);
    else run(true);
  }

  // Tell guests in another time zone whose clock the page follows
  const zone = $('ov-zone');
  if (zone && C.start) {
    const at = (tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, day: 'numeric', hour: 'numeric', minute: 'numeric' }).format(C.start);
    try { zone.hidden = at(C.tz) === at(undefined); } catch (e) { zone.hidden = false; /* an old phone that does not know the zone */ }
  }

  // Gold foil
  const foil = $('ov-scratch');
  const pen = foil && foil.querySelector('canvas').getContext('2d');
  // A phone that is out of memory gives no canvas; then the date is simply there.
  if (foil && !pen) { foil.classList.add('is-clear'); foil.querySelector('button').remove(); }
  if (pen) {
    const canvas = foil.querySelector('canvas'), button = foil.querySelector('button');
    const COLUMNS = 8, ROWS = 4, ENOUGH = 13, RADIUS = 23;
    const gone = new Set();
    let width = 0, height = 0, last = null, moved = 0, clear = false;

    const gild = () => {
      const box = foil.getBoundingClientRect(), ratio = Math.min(2, win.devicePixelRatio || 1);
      if (clear || !box.width || (Math.abs(foil.clientWidth - width) < 1 && Math.abs(foil.clientHeight - height) < 1)) return;
      width = foil.clientWidth; height = foil.clientHeight;
      canvas.width = width * ratio; canvas.height = height * ratio;
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      gone.clear();
      const gold = pen.createLinearGradient(0, 0, width, height * 0.9);
      [[0, '#C48F3A'], [0.28, '#F6DC9A'], [0.46, '#D5A24A'], [0.62, '#FFEDBE'], [0.8, '#DDB05C'], [1, '#BF8934']].forEach((stop) => gold.addColorStop(stop[0], stop[1]));
      pen.fillStyle = gold;
      pen.fillRect(0, 0, width, height);
      for (let i = 0; i < 90; i += 1) {
        const x = (i * 73.7) % width, y = (i * 41.3) % height;
        pen.fillStyle = i % 2 ? 'rgba(255,250,228,.16)' : 'rgba(120,72,14,.08)';
        pen.fillRect(x, y, 30 + (i * 17) % 90, 0.8);
      }
      pen.strokeStyle = 'rgba(120,76,18,.5)';
      pen.lineWidth = 1.6; pen.lineCap = 'round';
      pen.setLineDash([2, 6]);
      pen.beginPath();
      if (pen.roundRect) pen.roundRect(9, 9, width - 18, height - 18, 30); else pen.rect(9, 9, width - 18, height - 18);
      pen.stroke();
      pen.setLineDash([]);
    };

    const rub = (from, to) => {
      pen.globalCompositeOperation = 'destination-out';
      pen.lineCap = pen.lineJoin = 'round';
      [[RADIUS * 2 + 8, 0.08], [RADIUS * 2 + 4, 0.12], [RADIUS * 2, 1]].forEach((stroke) => {
        pen.strokeStyle = 'rgba(0,0,0,' + stroke[1] + ')';
        pen.lineWidth = stroke[0];
        pen.beginPath(); pen.moveTo(from[0], from[1]); pen.lineTo(to[0] + 0.01, to[1]); pen.stroke();
      });
      for (let i = 0; i < COLUMNS * ROWS; i += 1) {
        const x = (i % COLUMNS + 0.5) * width / COLUMNS, y = (Math.floor(i / COLUMNS) + 0.5) * height / ROWS;
        if (Math.hypot(x - to[0], y - to[1]) < 30) gone.add(i);
      }
    };

    const finish = (byButton) => {
      if (clear) return;
      clear = true;
      foil.classList.add('is-clear');
      if (byButton || doc.activeElement === button) {
        const date = foil.querySelector('.ov-scratch-under');
        date.tabIndex = -1;
        date.focus({ preventScroll: true });
      }
      button.remove();
      setTimeout(() => canvas.remove(), 1000);
      if (calm.matches || !foil.animate) return;
      for (let i = 0; i < 18; i += 1) {
        const fleck = doc.createElement('i'), x = width * (0.14 + 0.72 * ((i * 37) % 18) / 17), y = height * (0.3 + 0.4 * ((i * 5) % 7) / 6);
        fleck.className = 'ov-fleck';
        foil.append(fleck);
        const at = (dx, dy, turn, size) => 'translate(' + (x + dx) + 'px,' + (y + dy) + 'px) rotate(' + turn + 'deg) scale(' + size + ')';
        fleck.animate(
          [{ transform: at(0, 0, 0, 0.3), opacity: 1 }, { transform: at((x - width / 2) * 0.28, -26 - (i % 5) * 7, 160, 1), opacity: 1, offset: 0.35, easing: 'ease-in' }, { transform: at((x - width / 2) * 0.5, 74, 420, 0.8), opacity: 0 }],
          { duration: 1200 + (i % 4) * 160, easing: GLIDE, fill: 'forwards' }
        ).onfinish = () => fleck.remove();
      }
    };

    const point = (event) => { const box = foil.getBoundingClientRect(); return [event.clientX - box.left, event.clientY - box.top]; };
    foil.addEventListener('pointerdown', (event) => { last = point(event); moved = 0; });
    foil.addEventListener('pointermove', (event) => {
      if (clear || (!last && event.pointerType !== 'mouse')) return;
      if (event.pointerType === 'mouse' && !event.buttons) { last = null; return; }
      const next = point(event), from = last || next, step = Math.hypot(next[0] - from[0], next[1] - from[1]);
      if (step < 2) return;
      moved += step;
      if (moved > 10) { foil.classList.add('is-rubbed'); rub(from, next); }
      last = next;
      if (gone.size > ENOUGH) finish(false);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => foil.addEventListener(type, () => { last = null; }));
    button.addEventListener('click', (event) => { if (event.detail === 0 || moved < 12) finish(true); });
    gild();
    if (win.ResizeObserver) new ResizeObserver(gild).observe(foil);
  }

  // Photos
  const shots = all('#ov-shots .ov-shot');
  all('.ov-shot img,.ov-portrait img,ov-photo img').forEach((img) => {
    const drop = () => img.closest('.ov-shot,.ov-portrait,ov-photo').remove();
    if (img.complete && img.currentSrc && !img.naturalWidth) drop();
    else img.addEventListener('error', drop);
  });
  let viewer = null;
  const svg = (path) => '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' + path + '"/></svg>';
  function makeViewer() {
    viewer = doc.createElement('dialog');
    viewer.className = 'ov-viewer';
    const title = $('ov-shots').parentNode.querySelector('h2').textContent;
    viewer.setAttribute('aria-label', title);
    const track = doc.createElement('div'), place = doc.createElement('p');
    track.className = 'ov-track';
    track.tabIndex = 0;
    track.setAttribute('role', 'group');
    track.setAttribute('aria-label', title);
    place.className = 'ov-vh';
    place.setAttribute('role', 'status');
    all('.ov-shot', $('ov-shots')).forEach((shot) => {
      const cell = doc.createElement('div'), img = doc.createElement('img'), thumb = shot.querySelector('img');
      img.src = thumb.src; img.alt = thumb.alt;
      cell.append(img);
      track.append(cell);
    });
    viewer.append(track, place);
    const slide = (by) => track.scrollBy({ left: by * track.clientWidth, behavior: calm.matches ? 'auto' : 'smooth' });
    const control = (cls, label, path, act) => {
      const button = doc.createElement('button');
      button.type = 'button'; button.className = cls; button.innerHTML = svg(path);
      button.setAttribute('aria-label', label);
      button.addEventListener('click', act);
      viewer.append(button);
      return button;
    };
    control('ov-viewer-x', C.t.close, 'M18 6L6 18M6 6l12 12', () => viewer.close()).autofocus = true;
    if (track.children.length > 1) {
      const before = control('ov-viewer-p', C.t.previous, 'M15 18l-6-6 6-6', () => slide(-1));
      const next = control('ov-viewer-n', C.t.next, 'M9 18l6-6-6-6', () => slide(1));
      let settled = 0;
      const arrive = () => {
        const at = Math.round(track.scrollLeft / track.clientWidth) + 1, total = track.children.length;
        place.textContent = C.t.photoOf.replace('{n}', at).replace('{total}', total);
        before.setAttribute('aria-disabled', at === 1);
        next.setAttribute('aria-disabled', at === total);
      };
      viewer.arrive = arrive;
      track.addEventListener('scroll', () => { clearTimeout(settled); settled = setTimeout(arrive, 160); }, { passive: true });
    }
    track.addEventListener('click', (event) => { if (event.target.tagName !== 'IMG') viewer.close(); });
    viewer.addEventListener('keydown', (event) => {
      const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (by) { event.preventDefault(); slide(by); }
    });
    viewer.addEventListener('close', () => root.classList.remove('is-locked'));
    doc.body.append(viewer);
  }
  shots.forEach((shot) => shot.addEventListener('click', () => {
    if (!viewer) makeViewer();
    if (!viewer.showModal) return;
    viewer.showModal();
    root.classList.add('is-locked');
    const track = viewer.firstChild, place = all('.ov-shot', $('ov-shots')).indexOf(shot), large = track.children[place].firstChild;
    track.scrollLeft = place * track.clientWidth;
    if (viewer.arrive) viewer.arrive();
    const from = shot.getBoundingClientRect(), to = large.getBoundingClientRect();
    if (calm.matches || !to.width || !large.animate) return;
    const scale = Math.max(from.width / to.width, from.height / to.height);
    const x = from.left + from.width / 2 - to.left - to.width / 2, y = from.top + from.height / 2 - to.top - to.height / 2;
    large.animate([{ transform: 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')', opacity: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: GLIDE });
  }));

  // Replies
  const form = $('ov-form');
  if (form) {
    const thanks = $('ov-thanks'), error = $('ov-error'), guests = $('ov-guests'), send = form.querySelector('[type=submit]');
    const field = form.elements, output = guests.querySelector('output'), steps = all('[data-step]', guests);
    const KEY = 'ov-reply-' + C.slug;
    let number = 1, lastSent = '', replyId = '';
    // The same reply sent twice keeps its id, so the server stores it once when only its answer got lost.
    const withId = (reply) => {
      const text = JSON.stringify(reply);
      if (text !== lastSent) replyId = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
      lastSent = text;
      return JSON.stringify(Object.assign({ replyId: replyId }, reply));
    };
    const setNumber = (next) => {
      number = Math.min(20, Math.max(1, next));
      output.textContent = number;
      steps[0].setAttribute('aria-disabled', number === 1);
      steps[1].setAttribute('aria-disabled', number === 20);
    };
    steps.forEach((button) => button.addEventListener('click', () => setNumber(number + Number(button.dataset.step))));
    form.addEventListener('change', () => {
      form.classList.add('is-used');
      guests.classList.toggle('is-shut', field['ov-no'].checked);
    });
    field.guestName.addEventListener('input', () => { error.textContent = ''; field.guestName.removeAttribute('aria-invalid'); });

    const showThanks = (reply, focus) => {
      const note = thanks.querySelector('.ov-note');
      thanks.querySelector('.ov-h').textContent = C.t.thanks + ', ' + reply.guestName;
      thanks.querySelector('.ov-thanks-t').textContent = reply.attending ? C.t.thanksYes : C.t.thanksNo;
      note.hidden = !reply.message;
      note.querySelector('b').textContent = reply.guestName;
      note.querySelector('p').textContent = reply.message;
      form.hidden = true; thanks.hidden = false; answered = true;
      if (focus) thanks.focus({ preventScroll: true });
      if (focus && !calm.matches && thanks.animate) {
        thanks.animate([{ opacity: 0, transform: 'translateY(18px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 700, easing: GLIDE });
        thanks.querySelector('.ov-tick').animate([{ transform: 'scale(.3)' }, { transform: 'none' }], { duration: 800, easing: SPRING });
      }
      onScroll();
    };
    const showForm = (message) => {
      thanks.hidden = true; form.hidden = false; answered = false;
      error.textContent = message || '';
      if (message) error.focus();
    };
    const store = (reply) => { try { if (reply) localStorage.setItem(KEY, JSON.stringify(reply)); else localStorage.removeItem(KEY); } catch (e) { /* private browsing */ } };
    thanks.querySelector('button').addEventListener('click', () => { store(null); showForm(''); field.guestName.focus(); });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const guestName = field.guestName.value.trim();
      if (!guestName) {
        error.textContent = C.t.needName;
        field.guestName.setAttribute('aria-invalid', 'true');
        field.guestName.focus();
        return;
      }
      const attending = field['ov-yes'].checked;
      const reply = { guestName: guestName, attending: attending, guestCount: attending ? number : 1, message: field.message.value.trim() };
      if (doc.activeElement) doc.activeElement.blur();
      showThanks(reply, true);
      if (C.mode !== 'live') return;
      send.disabled = true;
      const abort = new AbortController(), limit = setTimeout(() => abort.abort(), 15000);
      fetch(C.rsvpUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: withId(reply), signal: abort.signal })
        .then((response) => {
          if (response.ok) { store(reply); return; }
          const status = response.status;
          showForm(status === 429 ? C.t.slow : status === 403 || status === 404 || status === 410 ? C.t.closed : C.t.failed);
        })
        .catch(() => showForm(C.t.failed))
        .then(() => { clearTimeout(limit); send.disabled = false; });
    });

    if (C.mode === 'live') {
      try {
        const reply = JSON.parse(localStorage.getItem(KEY));
        if (reply && typeof reply.guestName === 'string') showThanks(reply, false);
      } catch (e) { /* nothing stored */ }
    }
  }

  // Hashtag
  const hash = $('ov-hash');
  if (hash) hash.addEventListener('click', () => {
    const text = hash.textContent;
    if (!navigator.clipboard || text === C.t.copied) return;
    navigator.clipboard.writeText(text).then(() => {
      hash.textContent = $('ov-said').textContent = C.t.copied;
      setTimeout(() => { hash.textContent = text; $('ov-said').textContent = ''; }, 1400);
    }).catch(() => {});
  });

  function replay() {
    close();
    const button = reveal.querySelector('.ov-reveal-btn');
    if (button) button.focus({ preventScroll: true });
  }
  $('ov-replay').addEventListener('click', replay);

  const inset = (value) => Math.min(200, Math.max(0, Number(value) || 0)) + 'px';
  win.OvidSi = {
    replay: replay,
    open: open,
    setSafeArea: (top, bottom) => {
      root.style.setProperty('--sat', inset(top));
      root.style.setProperty('--sab', inset(bottom));
    },
    dispose: () => { alive = false; clearTimeout(timer); clearInterval(ticker); win.removeEventListener('scroll', onScroll); win.removeEventListener('resize', onResize); },
  };
  if (location.hash === '#open') skip();
  else close();
  onScroll();
  tell('ready');
})(window.OV);
`;
