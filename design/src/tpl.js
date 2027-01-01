const F = { cinzel: "'Cinzel', serif", vibes: "'Great Vibes', cursive", cormo: "'Cormorant Garamond', serif", play: "'Playfair Display', serif" };
const ART = { royal: '@@img:royal@@', nikah: '@@img:nikah@@', floral: '@@img:floral@@', sunset: '@@img:sunset@@' };
const NAMEY = { royal: 54, nikah: 50, floral: 48, sunset: 30 };
const WASH = { royal: '#D25E3A', nikah: '#78A574', floral: '#C9707F', sunset: '#CC6A48' };
const T = [
  { id: 'mandir', n: 'Sacred Mandir Classic', c: 'Sacred Temple', a: 'royal', pro: false, f: 'cinzel', ink: '#7A2814', tint: '', to: 0 },
  { id: 'noor', n: 'Emerald Noor Nikah', c: 'Nikah & Walima', a: 'nikah', pro: false, f: 'cinzel', ink: '#124935', tint: '', to: 0 },
  { id: 'peony', n: 'Blush Peony Wax Seal', c: 'Classic Floral', a: 'floral', pro: false, f: 'vibes', ink: '#6E3546', tint: '', to: 0 },
  { id: 'udaipur', n: 'Udaipur Lakeside Resort', c: 'Destination', a: 'sunset', pro: true, f: 'cormo', ink: '#7A3B28', tint: '', to: 0 },
  { id: 'maharaja', n: 'Maharaja Velvet Darbar', c: 'Royal Palace', a: 'royal', pro: true, f: 'play', ink: '#5C0F22', tint: '#7c1030', to: 0.55 },
  { id: 'vrindavan', n: 'Vrindavan Peacock Flute', c: 'Sacred Temple', a: 'nikah', pro: true, f: 'cinzel', ink: '#0E4A52', tint: '#0b6a86', to: 0.6 },
  { id: 'kailash', n: 'Kailash Divine Union', c: 'Sacred Temple', a: 'sunset', pro: true, f: 'cinzel', ink: '#1E2749', tint: '#3a4f9a', to: 0.62 },
  { id: 'marigold', n: 'Marigold Jharokha', c: 'Royal Palace', a: 'royal', pro: false, f: 'play', ink: '#8A3B08', tint: '#d9780f', to: 0.42 },
  { id: 'himalaya', n: 'Himalayan Mist Estate', c: 'Destination', a: 'sunset', pro: false, f: 'cormo', ink: '#2F4A3C', tint: '#5f8f7c', to: 0.6 },
].map((t) => ({ ...t, img: ART[t.a], wash: WASH[t.a], font: F[t.f], y: NAMEY[t.a] + '%', up: t.f === 'cinzel' ? 'uppercase' : 'none', k: t.f === 'vibes' ? 1.45 : t.f === 'cormo' ? 1.22 : 1 }));
