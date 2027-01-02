// Pictures for the tests, made without any picture program.
import { crc32, deflateSync } from 'node:zlib';

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};

/** A PNG of this size. paint(x, y) -> [red, green, blue, alpha]; without it the picture is a soft two-colour fade. */
export function pngOf(width, height, paint = (x, y) => [200 - Math.round((60 * y) / height), 120 + Math.round((80 * x) / width), 150, 255]) {
  const rows = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) rows.set(paint(x, y), y * (width * 4 + 1) + 1 + x * 4);
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

/** Numbers that look like chance and are the same on every run. */
export function noise(seed = 1) {
  let state = seed;
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state >>> 24; };
}

/** The first bytes of a JPEG of this size: enough to read its size from, not a picture that can be shown. */
export function jpegStart(width, height) {
  const size = Buffer.alloc(19);
  size.set([0xff, 0xc0, 0, 17, 8]);
  size.writeUInt16BE(height, 5);
  size.writeUInt16BE(width, 7);
  return Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16]), Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'latin1'), size]);
}
