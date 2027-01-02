// Reads and writes the zip file a template travels in (contract section 11.4).
//
// A plain browser module with nothing of Node in it: the admin panel loads this same file, and so does the command line
// tool. It needs no zip program.
//
// The reader trusts nothing. It takes the list of files at the end of the zip, compares it with what stands in front of
// each file, and unpacks a file only up to the size the list names. Whatever two programs could read in two ways is
// refused. The writer stores the files as they are, with a fixed date, so the same files always give the same bytes.

const MB = 1024 * 1024;
/** zipBytes: the zip itself. unpackedBytes: everything in it together. files: entries, folders included. */
export const ZIP_LIMITS = Object.freeze({ zipBytes: 20 * MB, unpackedBytes: 60 * MB, files: 100, nameLength: 200 });

/** What is wrong with a zip, as a sentence for the person who brought it. */
export class ZipTrouble extends Error {}

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;
const [LOCAL_SIZE, CENTRAL_SIZE, END_SIZE] = [30, 46, 22];
const [STORED, DEFLATED] = [0, 8];
const [ENCRYPTED, SIZES_AFTER_DATA, STRONGLY_ENCRYPTED, UTF8, HIDDEN_LIST] = [1, 8, 0x40, 0x800, 0x2000];
// 1 January 1980, the first day a zip can name.
const [TIME, DATE] = [0, 0x21];
const MISSING = 0xffffffff;

const DAMAGED = 'The zip is damaged. Pack the template again, or ask for the file again.';
const shown = (name) => JSON.stringify(name.length > 80 ? `${name.slice(0, 78)}...` : name);

let table;
function crc32(bytes) {
  table ??= Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  let crc = MISSING;
  for (let i = 0; i < bytes.length; i += 1) crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ MISSING) >>> 0;
}

// Names that Windows reads as a device, whatever follows the dot.
const DEVICE = /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i;
// Controls, signs that turn the reading direction, and what no file system takes in a name.
const BAD_SIGN = /[\p{Cc}\p{Cf}\p{Co}\p{Cn}\\:*?"<>|]/u;

/** Whether a name stays inside the folder it is unpacked into, on every system. A folder ends with /. */
function isPlainName(name, limits = ZIP_LIMITS) {
  if (!name || name.length > limits.nameLength || BAD_SIGN.test(name)) return false;
  const parts = (name.endsWith('/') ? name.slice(0, -1) : name).split('/');
  return parts.every((part) => part && part !== '.' && part !== '..' && part === part.trim() && !part.endsWith('.') && !DEVICE.test(part));
}

/** The same file on a Mac or on Windows: letters compared without their case, accents written one way. */
const sameAs = (name) => name.normalize('NFC').toLowerCase();

/** Takes name after name, and throws when one is there twice or stands for a file and for a folder. */
function nameBook() {
  const files = new Set();
  const folders = new Set();
  const both = (name) => new ZipTrouble(`${shown(name)} is in the zip as a file and as a folder.`);
  return (given) => {
    const isFolder = given.endsWith('/');
    const name = isFolder ? given.slice(0, -1) : given;
    const key = sameAs(name);
    if (files.has(key)) throw isFolder ? both(name) : new ZipTrouble(`${shown(name)} is in the zip twice.`);
    if (!isFolder && folders.has(key)) throw both(name);
    const parts = key.split('/');
    for (let i = 1; i < parts.length; i += 1) {
      const above = parts.slice(0, i).join('/');
      if (files.has(above)) throw both(above);
      folders.add(above);
    }
    (isFolder ? folders : files).add(key);
  };
}

/** Where the last record of the zip begins, or -1. It must end exactly where the zip ends. */
function findEnd(view) {
  for (let at = view.byteLength - END_SIZE; at >= Math.max(0, view.byteLength - END_SIZE - 0xffff); at -= 1) {
    if (view.getUint32(at, true) === END && at + END_SIZE + view.getUint16(at + 20, true) === view.byteLength) return at;
  }
  return -1;
}

/** The list of files that ends at `end`: [{ name, raw, flags, method, crc, packed, size, offset, isLink }], and where it begins. */
function readList(bytes, view, end, limits) {
  const refuse = (message = DAMAGED) => { throw new ZipTrouble(message); };
  const [disk, listDisk, here, count, size, offset] = [view.getUint16(end + 4, true), view.getUint16(end + 6, true), view.getUint16(end + 8, true), view.getUint16(end + 10, true), view.getUint32(end + 12, true), view.getUint32(end + 16, true)];
  if (disk || listDisk) refuse('The zip is one part of several. Pack the template as one file.');
  if (count === 0xffff || size === MISSING || offset === MISSING) refuse('The zip is written in the way of very large files, which a template never needs. Pack it again.');
  if (here !== count || offset + size !== end) refuse();
  if (!count) refuse('The zip is empty.');
  if (count > limits.files) refuse(`The zip holds more than ${limits.files} files. A template is a handful of files: pack only its folder.`);

  const decoder = new TextDecoder('utf-8', { fatal: true });
  const entries = [];
  let at = offset;
  for (let i = 0; i < count; i += 1) {
    if (at + CENTRAL_SIZE > end || view.getUint32(at, true) !== CENTRAL) refuse();
    const [nameLength, extraLength, noteLength] = [view.getUint16(at + 28, true), view.getUint16(at + 30, true), view.getUint16(at + 32, true)];
    const next = at + CENTRAL_SIZE + nameLength + extraLength + noteLength;
    if (next > end) refuse();
    const raw = bytes.subarray(at + CENTRAL_SIZE, at + CENTRAL_SIZE + nameLength);
    let name;
    try { name = decoder.decode(raw); } catch { name = ''; }
    if (!isPlainName(name, limits)) {
      refuse(`The zip has a file with a name that is not allowed: ${shown(name || Array.from(raw.subarray(0, 40), (c) => String.fromCharCode(c)).join(''))}. Names look like art/back.webp: no .., no \\, nothing in front of the first folder.`);
    }
    const entry = {
      name, raw, flags: view.getUint16(at + 8, true), method: view.getUint16(at + 10, true), crc: view.getUint32(at + 16, true), packed: view.getUint32(at + 20, true),
      size: view.getUint32(at + 24, true), offset: view.getUint32(at + 42, true),
      // Unix programs store a link as a file that holds the place it points to.
      isLink: view.getUint8(at + 5) === 3 && ((view.getUint32(at + 38, true) >>> 16) & 0o170000) === 0o120000,
    };
    if (view.getUint16(at + 34, true)) refuse('The zip is one part of several. Pack the template as one file.');
    if (entry.packed === MISSING || entry.size === MISSING || entry.offset === MISSING) refuse('The zip is written in the way of very large files, which a template never needs. Pack it again.');
    entries.push(entry);
    at = next;
  }
  if (at !== end) refuse();
  return { entries, listStart: offset };
}

/** Compares an entry with what stands in front of its data, and returns where the data lies. */
function placeOf(entry, bytes, view, listStart) {
  const { name, offset, flags, method } = entry;
  const refuse = (message = DAMAGED) => { throw new ZipTrouble(message); };
  if (flags & (ENCRYPTED | STRONGLY_ENCRYPTED | HIDDEN_LIST)) refuse('The zip is protected with a password. Pack it again without one.');
  if (entry.isLink) refuse(`${shown(name)} is a link to another file. Put the file itself into the zip.`);
  if (method !== STORED && method !== DEFLATED) refuse(`${shown(name)} is packed in a way that cannot be read here. Use the zip of your computer, or: node web/tools/template.mjs pack <folder>.`);
  if (offset + LOCAL_SIZE > listStart || view.getUint32(offset, true) !== LOCAL) refuse();
  const [nameLength, extraLength] = [view.getUint16(offset + 26, true), view.getUint16(offset + 28, true)];
  const start = offset + LOCAL_SIZE + nameLength + extraLength;
  const end = start + entry.packed;
  if (end > listStart) refuse();
  const sameName = nameLength === entry.raw.length && entry.raw.every((byte, i) => byte === bytes[offset + LOCAL_SIZE + i]);
  if (!sameName || view.getUint16(offset + 6, true) !== flags || view.getUint16(offset + 8, true) !== method) refuse();
  // Programs that write a zip in one go put the sizes after the data. Then only the list at the end counts.
  const sizesHere = !(flags & SIZES_AFTER_DATA);
  if (sizesHere && (view.getUint32(offset + 14, true) !== entry.crc || view.getUint32(offset + 18, true) !== entry.packed || view.getUint32(offset + 22, true) !== entry.size)) refuse();
  if (method === STORED && entry.packed !== entry.size) refuse();
  if (name.endsWith('/') && entry.size) refuse();
  return { start, end };
}

/** The bytes a packed entry unpacks to, or null when they are not exactly `size` bytes. Never reads further than that. */
async function unpacked(data, size) {
  const out = new Uint8Array(size);
  let filled = 0;
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return filled === size ? out : null;
      if (filled + value.length > size) { await reader.cancel().catch(() => {}); return null; }
      out.set(value, filled);
      filled += value.length;
    }
  } catch {
    return null;
  }
}

/**
 * readZip(bytes, limits = ZIP_LIMITS) -> Promise<[{ name, bytes }]>
 *
 * bytes: a Uint8Array or an ArrayBuffer. The files come in the order of the zip, folders left out, names with / between
 * folders. Rejects with a ZipTrouble whose message can be shown as it is: no zip, damaged, protected with a password,
 * too large, a name that points out of its folder, a name that is there twice.
 */
export async function readZip(given, limits = ZIP_LIMITS) {
  const bytes = given instanceof Uint8Array ? given : new Uint8Array(given);
  const refuse = (message = DAMAGED) => { throw new ZipTrouble(message); };
  if (bytes.length > limits.zipBytes) refuse(`The zip has ${(bytes.length / MB).toFixed(1)} MB. It can have at most ${limits.zipBytes / MB} MB.`);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = findEnd(view);
  // A zip that lost its end still begins like one.
  if (end < 0) refuse(bytes.length >= END_SIZE && view.getUint32(0, true) === LOCAL ? DAMAGED : 'This is not a zip file.');

  const { entries, listStart } = readList(bytes, view, end, limits);
  const note = nameBook();
  let total = 0;
  for (const entry of entries) {
    note(entry.name);
    entry.place = placeOf(entry, bytes, view, listStart);
    total += entry.size;
  }
  if (total > limits.unpackedBytes) refuse(`The zip unpacks to more than ${limits.unpackedBytes / MB} MB.`);
  // Files that share bytes are how a small zip is made to unpack to a very large one.
  const inOrder = [...entries].sort((a, b) => a.offset - b.offset);
  for (let i = 1; i < inOrder.length; i += 1) if (inOrder[i].offset < inOrder[i - 1].place.end) refuse();

  const files = [];
  for (const entry of entries) {
    if (entry.name.endsWith('/')) continue;
    const data = bytes.subarray(entry.place.start, entry.place.end);
    const content = entry.method === STORED ? data.slice() : await unpacked(data, entry.size);
    if (!content || crc32(content) !== entry.crc) refuse(`${shown(entry.name)} is damaged: it does not unpack to what the zip says. Pack the template again.`);
    files.push({ name: entry.name, bytes: content });
  }
  return files;
}

/**
 * writeZip(files) -> Uint8Array
 *
 * files: [{ name, bytes }] in the order they should have. Nothing is compressed: pictures are packed already, and so
 * the bytes depend on nothing but the files.
 */
export function writeZip(files) {
  const note = nameBook();
  const encoder = new TextEncoder();
  const entries = files.map(({ name, bytes }) => {
    if (!isPlainName(name) || name.endsWith('/')) throw new ZipTrouble(`${shown(String(name))} cannot be the name of a file in a zip.`);
    note(name);
    return { name: encoder.encode(name), bytes, crc: crc32(bytes) };
  });
  const listSize = entries.reduce((sum, { name }) => sum + CENTRAL_SIZE + name.length, 0);
  const dataSize = entries.reduce((sum, { name, bytes }) => sum + LOCAL_SIZE + name.length + bytes.length, 0);
  const out = new Uint8Array(dataSize + listSize + END_SIZE);
  const view = new DataView(out.buffer);
  const put = (at, values) => values.reduce((place, [width, value]) => { if (width === 2) view.setUint16(place, value, true); else view.setUint32(place, value, true); return place + width; }, at);
  /** The values both headers share: what is needed to read it, flags, method, time, date, checksum, two sizes, length of the name, no extras. */
  const shared = ({ name, bytes, crc }) => [[2, 20], [2, UTF8], [2, STORED], [2, TIME], [2, DATE], [4, crc], [4, bytes.length], [4, bytes.length], [2, name.length], [2, 0]];

  let at = 0;
  let listAt = dataSize;
  for (const entry of entries) {
    const offset = at;
    at = put(at, [[4, LOCAL], ...shared(entry)]);
    out.set(entry.name, at);
    out.set(entry.bytes, at + entry.name.length);
    at += entry.name.length + entry.bytes.length;
    // After the shared values: no note, first part, no attributes inside or outside, where the file begins.
    listAt = put(listAt, [[4, CENTRAL], [2, 20], ...shared(entry), [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]);
    out.set(entry.name, listAt);
    listAt += entry.name.length;
  }
  put(listAt, [[4, END], [2, 0], [2, 0], [2, entries.length], [2, entries.length], [4, listSize], [4, dataSize], [2, 0]]);
  return out;
}
