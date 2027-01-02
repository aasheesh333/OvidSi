// Runs inside preview.html. The Worker serves that page as a stranger to the panel: no sign-in, no storage, no requests.
// The panel posts what to show, and this draws it with the engine that also draws the live page.
import { renderPage } from './lib/engine.js';

// A sandboxed page has no origin of its own; its address still says where it came from.
const HOME = new URL(location.href).origin;
const among = (map, id) => (map && Object.hasOwn(map, id) ? map[id] : '');

function show({ template, details, categories, lang, poster, watermark, photos, assets, now }) {
  const html = renderPage({
    template, details, categories, lang, now, slug: 'preview', watermark: watermark !== false, mode: poster ? 'poster' : 'preview', assetBase: '/_a',
    photoUrl: (id) => among(photos, id),
    // A picture that is not saved yet comes with the message; a saved one is asked from the server like on a live page.
    assetUrl: (id) => among(assets, id) || `/v1/assets/${id}`,
  });
  window.OvidSi?.dispose?.();
  document.open();
  document.write(html);
  document.close();
  // Writing a new document removes every listener, this one included.
  window.addEventListener('message', onMessage);
}

const ACTIONS = {
  show,
  closed: () => { window.scrollTo(0, 0); window.OvidSi?.replay?.(); },
  open: () => { window.OvidSi?.open?.(); window.scrollTo(0, 0); },
  scrolled: () => { window.OvidSi?.open?.(); window.scrollTo(0, window.innerHeight * 1.6); },
};

function onMessage(event) {
  if (event.source !== window.parent || event.origin !== HOME) return;
  const { type, payload } = Object(event.data);
  if (Object.hasOwn(ACTIONS, type)) ACTIONS[type](Object(payload));
}

window.addEventListener('message', onMessage);
window.parent.postMessage(JSON.stringify({ type: 'frame' }), HOME);
