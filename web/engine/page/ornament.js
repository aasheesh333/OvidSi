// A small line-drawn motif per style, set between two hairlines. Drawn on a 40 x 40 grid.

const around = (n, draw, step = 360 / n) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${+(i * step).toFixed(2)} 20 20)">${draw}</g>`).join('');

const MOTIFS = {
  lotus: '<path d="M20 9c4 4.5 4 12 0 17-4-5-4-12.5 0-17zM11 13c5 2 8 7 9 13-6-1-10-6-9-13zM29 13c-5 2-8 7-9 13 6-1 10-6 9-13zM5 20c5-.5 11 2 15 6-6 3-13 .5-15-6zM35 20c-5-.5-11 2-15 6 6 3 13 .5 15-6z"/><path d="M12 31h16"/>',
  arch: '<path d="M9 33V19c0-3 2-3.5 2.5-6 3-.5 3.5-3 5.5-3.5 1.5-.5 2-2.5 3-4.5 1 2 1.5 4 3 4.5 2 .5 2.5 3 5.5 3.5.5 2.5 2.5 3 2.5 6v14z"/><path d="M14 33V20c0-4 3-5 6-9 3 4 6 5 6 9v13"/>',
  star: `<path d="M20 6l4 4h6v6l4 4-4 4v6h-6l-4 4-4-4h-6v-6l-4-4 4-4v-6h6z"/><path d="M20 12l2.3 2.3h3.4v3.4L28 20l-2.3 2.3v3.4h-3.4L20 28l-2.3-2.3h-3.4v-3.4L12 20l2.3-2.3v-3.4h3.4z"/>`,
  sprig: '<path d="M20 35V13"/><path d="M20 13c-3-2.5-3-6 0-9 3 3 3 6.5 0 9zM20 21c-5 .5-8-2-9-6 4-.5 8 1.5 9 6zM20 21c5 .5 8-2 9-6-4-.5-8 1.5-9 6zM20 29c-5 .5-8-2-9-6 4-.5 8 1.5 9 6zM20 29c5 .5 8-2 9-6-4-.5-8 1.5-9 6z"/>',
  lamp: '<path d="M6 24h28c-2 7-7 9-14 9S8 31 6 24z"/><path d="M20 20c-3.5-3-2.5-7 0-12 2.5 5 3.5 9 0 12z"/><path d="M12 28h16"/>',
  diamond: '<path d="M20 5l15 15-15 15L5 20z"/><path d="M20 12l8 8-8 8-8-8z"/><circle cx="20" cy="20" r="1.8"/>',
  rays: `<circle cx="20" cy="20" r="4"/>${around(12, '<path d="M20 12V5"/>')}`,
  wave: '<path d="M4 17c4-5 8-5 12 0s8 5 12 0c2.7-3.3 5.3-4.5 8-3.5"/><path d="M4 25c4-5 8-5 12 0s8 5 12 0c2.7-3.3 5.3-4.5 8-3.5"/>',
  balloon: '<path d="M20 5c6 0 9.5 4.5 9.5 10 0 5.5-4.5 10.5-9.5 11-5-.5-9.5-5.5-9.5-11C10.5 9.5 14 5 20 5z"/><path d="M18 29h4l-2-3zM20 29c-2 3 2 4 0 7"/><path d="M15 13c.5-2 1.5-3 3-3.5"/>',
  flower: `<circle cx="20" cy="20" r="3.5"/>${around(8, '<path d="M20 16.5c-3.5-3-3-8 0-10.5 3 2.5 3.5 7.5 0 10.5z"/>')}`,
};

const BY_STYLE = {
  temple: 'lotus', palace: 'arch', nikah: 'star', sikh: 'rays', south: 'lamp', textile: 'diamond',
  floral: 'sprig', modern: 'diamond', destination: 'wave', kids: 'balloon', glam: 'rays', festive: 'flower',
};

export const ornament = (style) =>
  `<div class="ov-orn" aria-hidden="true"><svg width="34" height="34" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round">${MOTIFS[BY_STYLE[style] ?? 'diamond']}</svg></div>`;
