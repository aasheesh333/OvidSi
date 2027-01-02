// The zip reader and writer for templates: what the tool packs is read back, what other programs pack is read too,
// and a file from a stranger is refused before it can do any harm.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { readZip, writeZip, ZIP_LIMITS, ZipTrouble } from '../tools/lib/template-zip.mjs';
import { LINK, zipOf } from './support/zips.mjs';

const text = (bytes) => Buffer.from(bytes).toString('utf8');
const FILES = [
  { name: 'template.json', bytes: Buffer.from('{"id":"t"}') }, { name: 'layout.html', bytes: Buffer.from('<p>नमस्ते</p>') },
  { name: 'art/back.webp', bytes: Buffer.from(Array.from({ length: 3000 }, (_, i) => (i * 37) % 251)) }, { name: 'art/empty.webp', bytes: Buffer.alloc(0) },
];
const sameFiles = (read, wanted) => assert.deepEqual(read.map(({ name, bytes }) => [name, Buffer.from(bytes).toString('hex')]), wanted.map(({ name, bytes }) => [name, Buffer.from(bytes).toString('hex')]));
const refuses = async (zip, message, limits) => {
  await assert.rejects(() => readZip(zip, limits), (error) => { assert.ok(error instanceof ZipTrouble, String(error.stack)); assert.match(error.message, message); return true; });
};

test('what is written is read back, and the same files always give the same bytes', async () => {
  const zip = writeZip(FILES);
  sameFiles(await readZip(zip), FILES);
  assert.equal(createHash('sha256').update(zip).digest('hex'), createHash('sha256').update(writeZip(FILES.map((file) => ({ ...file })))).digest('hex'));
  // Stored as they are, so no program version can change the bytes; dated 1 January 1980.
  assert.equal(Buffer.from(zip).readUInt16LE(8), 0);
  assert.equal(Buffer.from(zip).readUInt16LE(12), 0x21);
  assert.ok(Buffer.from(zip).includes(Buffer.from('<p>नमस्ते</p>')));
  sameFiles(await readZip(zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength)), FILES);
  assert.throws(() => writeZip([{ name: '../x', bytes: Buffer.alloc(1) }]), ZipTrouble);
  assert.throws(() => writeZip([FILES[0], FILES[0]]), /twice/);
});

test('zips of other programs are read: packed, with folders, with sizes after the data, with notes', async () => {
  const entries = FILES.map(({ name, bytes }) => ({ name, data: bytes }));
  sameFiles(await readZip(zipOf(entries)), FILES);
  sameFiles(await readZip(zipOf(entries.map((entry) => ({ ...entry, method: 0 })))), FILES);
  sameFiles(await readZip(zipOf(entries.map((entry) => ({ ...entry, descriptor: true, flags: 0x800 })), { comment: 'made on a Mac' })), FILES);
  const withFolders = [{ name: 'paper/', data: '', method: 0 }, { name: 'paper/art/', data: '', method: 0 }, ...entries.map((entry) => ({ ...entry, name: `paper/${entry.name}`, comment: 'x', extra: Buffer.from([0x55, 0x54, 1, 0, 0]) }))];
  sameFiles(await readZip(zipOf(withFolders)), FILES.map((file) => ({ ...file, name: `paper/${file.name}` })));
  sameFiles(await readZip(zipOf(entries, { before: Buffer.from('#!/bin/sh\n') })), FILES);
  assert.equal((await readZip(zipOf([{ name: 'a.txt', data: 'x'.repeat(200000) }])))[0].bytes.length, 200000);
});

test('a file that is no zip, or a broken one, is refused with a sentence', async () => {
  const good = zipOf([{ name: 'template.json', data: '{}' }, { name: 'art/a.webp', data: 'x'.repeat(500) }]);
  await refuses(Buffer.from('GIF89a and so on, long enough to be looked at'), /not a zip file/);
  await refuses(Buffer.alloc(0), /not a zip file/);
  await refuses(Buffer.from('PK'), /not a zip file/);
  await refuses(zipOf([]), /is empty/);
  await refuses(good.subarray(0, good.length - 9), /damaged/);
  await refuses(good.subarray(0, 40), /damaged/);
  await refuses(Buffer.concat([good, Buffer.from('more')]), /damaged/);
  for (let at = 0; at < good.length; at += 7) {
    const torn = Buffer.from(good);
    torn[at] ^= 0x55;
    const outcome = await readZip(torn).then((files) => files, (error) => error);
    // One changed byte is either found or lies in a part that holds no content, such as a date.
    if (outcome instanceof Error) assert.ok(outcome instanceof ZipTrouble, `byte ${at}: ${outcome.stack}`);
    else sameFiles(outcome, [{ name: 'template.json', bytes: Buffer.from('{}') }, { name: 'art/a.webp', bytes: Buffer.from('x'.repeat(500)) }]);
  }
  await refuses(zipOf([{ name: 'a', data: 'hello' }], { end: { offset: 3 } }), /damaged/);
  await refuses(zipOf([{ name: 'a', data: 'hello' }], { end: { count: 2 } }), /damaged/);
  await refuses(zipOf([{ name: 'a', data: 'hello' }], { end: { size: 10 } }), /damaged/);
  await refuses(zipOf([{ name: 'a', data: 'hello', central: { offset: 999999 } }]), /damaged/);
  await refuses(zipOf([{ name: 'a', data: 'hello', central: { crc: 1 }, local: { crc: 1 } }]), /"a" is damaged/);
  await refuses(zipOf([{ name: 'a', data: 'hello', body: Buffer.from('not deflate at all') }]), /"a" is damaged/);
  await refuses(zipOf([{ name: 'a', data: 'hello', method: 0, central: { size: 4 }, local: { size: 4 } }]), /damaged/);
});

test('what only some programs would read the same way is refused', async () => {
  await refuses(zipOf([{ name: 'a', data: 'x', flags: 1 }]), /password/);
  await refuses(zipOf([{ name: 'a', data: 'x', flags: 0x41 }]), /password/);
  await refuses(zipOf([{ name: 'a', data: 'x', central: { flags: 0 }, local: { flags: 1 } }]), /damaged|password/);
  for (const method of [1, 9, 12, 14, 93, 99]) await refuses(zipOf([{ name: 'a', data: 'x', method, body: Buffer.from('x') }]), /packed in a way/);
  await refuses(zipOf([{ name: 'a', data: 'x', local: { name: 'b' } }]), /damaged/);
  await refuses(zipOf([{ name: 'a', data: 'x', local: { method: 0 } }]), /damaged/);
  await refuses(zipOf([{ name: 'a', data: 'hello', local: { size: 2 } }]), /damaged/);
  await refuses(zipOf([{ name: 'a', data: 'x', central: { size: 0xffffffff } }]), /very large files/);
  await refuses(zipOf([{ name: 'a', data: 'x' }], { end: { count: 0xffff } }), /very large files/);
  await refuses(zipOf([{ name: 'a', data: 'x' }], { end: { disk: 1 } }), /one part of several/);
  await refuses(zipOf([{ name: 'a', data: 'x', central: { disk: 2 } }]), /one part of several/);
  await refuses(zipOf([{ name: 'art/a.webp', data: '/etc/passwd', ...LINK }]), /is a link/);
  // Two names for the same bytes: the second entry points at the first one's data.
  await refuses(zipOf([{ name: 'a', data: 'hello' }, { name: 'b', data: 'hello', central: { offset: 0 } }]), /damaged/);
  await refuses(zipOf([{ name: 'a', data: 'hello' }, { name: 'a', data: 'hello', central: { offset: 0 } }]), /twice|damaged/);
});

test('names that point anywhere but into the template are refused', async () => {
  const names = ['../evil', 'a/../../evil', '..', '.', './a', 'a/./b', '/etc/passwd', 'C:/x', 'c:x', 'a\\b', '..\\evil', 'a//b', '//server/x', 'a\0.webp', 'a\nb', 'a\u202Eb', ' a', 'a ', 'a/ b', 'x'.repeat(201), 'art/a.webp:stream', 'a?b', 'a*b', 'CON', 'art/nul.webp'];
  for (const name of names) await refuses(zipOf([{ name: 'template.json', data: '{}' }, { name, data: 'x' }]), /name that is not allowed/);
  await refuses(zipOf([{ name: Buffer.from([0x61, 0xff, 0xfe]), data: 'x' }]), /name that is not allowed/);
  for (const [first, second] of [['art/a.webp', 'art/a.webp'], ['art/a.webp', 'art/A.webp'], ['ART/a.webp', 'art/a.webp'], ['art/é.webp', 'art/e\u0301.webp']]) {
    await refuses(zipOf([{ name: first, data: 'x' }, { name: second, data: 'y' }]), /twice/);
  }
  // A folder and a file cannot share a name either.
  await refuses(zipOf([{ name: 'art', data: 'x' }, { name: 'art/a.webp', data: 'y' }]), /as a file and as a folder/);
  await refuses(zipOf([{ name: 'art/', data: 'not empty', method: 0 }]), /damaged/);
});

test('a zip cannot unpack to more than it may, whatever it says about itself', async () => {
  const zeros = Buffer.alloc(8 * 1024 * 1024);
  const small = deflateRawSync(zeros);
  assert.ok(small.length < 10000);
  // Honest about its size: refused before anything is unpacked.
  const many = Array.from({ length: 8 }, (_, i) => ({ name: `a${i}`, data: zeros, body: small }));
  await refuses(zipOf(many), /unpacks to more than 60 MB/);
  await refuses(zipOf(many.slice(0, 2)), /unpacks to more than 1 MB/, { ...ZIP_LIMITS, unpackedBytes: 1024 * 1024 });
  // Lying about its size: unpacking stops where the stated size ends.
  const started = performance.now();
  await refuses(zipOf([{ name: 'a', data: zeros, body: small, central: { size: 100 }, local: { size: 100 } }]), /"a" is damaged/);
  await refuses(zipOf([{ name: 'a', data: zeros, body: small, descriptor: true, central: { size: 100 } }]), /"a" is damaged/);
  assert.ok(performance.now() - started < 2000);
  await refuses(Buffer.alloc(ZIP_LIMITS.zipBytes + 1), /at most 20 MB/);
  await refuses(zipOf(Array.from({ length: ZIP_LIMITS.files + 1 }, (_, i) => ({ name: `f${i}`, data: '' }))), /more than 100 files/);
  sameFiles(await readZip(zipOf(many.slice(0, 7))), many.slice(0, 7).map(({ name }) => ({ name, bytes: zeros })));
});

test('the reader is a plain browser module', () => {
  const source = readFileSync(new URL('../tools/lib/template-zip.mjs', import.meta.url), 'utf8');
  assert.ok(!/\bimport\b|\brequire\(|\bBuffer\b|\bprocess\b/.test(source.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')), 'no imports and nothing of Node');
  assert.equal(text((FILES[1]).bytes), '<p>नमस्ते</p>');
});
