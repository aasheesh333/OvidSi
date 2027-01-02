// Builds zip files byte by byte for the tests, as other programs write them and as nobody should.
import { crc32, deflateRawSync } from 'node:zlib';

const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n & 0xffff); return b; };
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; };

/**
 * zipOf(entries, options) -> Buffer
 *
 * entry: { name, data, method = 8, flags = 0, descriptor, attrs, madeBy, extra, comment, local: {...}, central: {...} }
 *   descriptor   sizes and checksum follow the data, as macOS writes them
 *   local, central   values that replace the true ones in that header: { name, method, flags, crc, packed, size, offset }
 * options: { comment, before, after, end: {...} }   end replaces values of the last record: { count, size, offset, disk }
 */
export function zipOf(entries, { comment = '', before = Buffer.alloc(0), after = Buffer.alloc(0), end = {} } = {}) {
  const chunks = [before];
  const list = [];
  let at = before.length;
  for (const entry of entries) {
    const data = Buffer.from(entry.data ?? '');
    const method = entry.method ?? 8;
    const body = entry.body ?? (method === 8 ? deflateRawSync(data) : data);
    const flags = (entry.flags ?? 0) | (entry.descriptor ? 8 : 0);
    const real = { name: entry.name, method, flags, crc: crc32(data), packed: body.length, size: data.length, offset: at, extra: entry.extra ?? Buffer.alloc(0) };
    const local = { ...real, ...(entry.descriptor && { crc: 0, packed: 0, size: 0 }), ...entry.local };
    const localName = Buffer.from(local.name);
    const header = Buffer.concat([u32(0x04034b50), u16(20), u16(local.flags), u16(local.method), u16(0), u16(0x21), u32(local.crc), u32(local.packed), u32(local.size), u16(localName.length), u16(local.extra.length), localName, local.extra]);
    const tail = entry.descriptor ? Buffer.concat([u32(0x08074b50), u32(real.crc), u32(real.packed), u32(real.size)]) : Buffer.alloc(0);
    chunks.push(header, body, tail);
    at += header.length + body.length + tail.length;
    list.push({ ...real, comment: entry.comment ?? '', attrs: entry.attrs ?? 0, madeBy: entry.madeBy ?? 20, ...entry.central });
  }
  const offset = at;
  const central = list.map((entry) => {
    const [name, note] = [Buffer.from(entry.name), Buffer.from(entry.comment)];
    return Buffer.concat([u32(0x02014b50), u16(entry.madeBy), u16(20), u16(entry.flags), u16(entry.method), u16(0), u16(0x21), u32(entry.crc), u32(entry.packed), u32(entry.size),
      u16(name.length), u16(entry.extra.length), u16(note.length), u16(entry.disk ?? 0), u16(0), u32(entry.attrs), u32(entry.offset), name, entry.extra, note]);
  });
  const size = central.reduce((sum, part) => sum + part.length, 0);
  const note = Buffer.from(comment);
  const last = { count: list.length, size, offset, disk: 0, ...end };
  return Buffer.concat([...chunks, ...central, u32(0x06054b50), u16(last.disk), u16(last.disk), u16(last.count), u16(last.count), u32(last.size), u32(last.offset), u16(end.commentLength ?? note.length), note, after]);
}

/** A link as Unix zip programs store it. */
export const LINK = { madeBy: (3 << 8) | 20, attrs: (0o120777 << 16) >>> 0 };
