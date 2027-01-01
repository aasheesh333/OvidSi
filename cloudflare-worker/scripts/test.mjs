// Runs the tests inside workerd, with Google's Firestore emulator next to them. npm test [-- vitest arguments]
// The emulator is the one firebase-tools 15.40.0 uses, the last that runs on Java 21. It is downloaded once.
import { spawn } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, renameSync } from 'node:fs';
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const WORKER = join(import.meta.dirname, '..');
const FILE = 'cloud-firestore-emulator-v1.22.0.jar';
const CACHE = process.env.FIREBASE_EMULATORS_PATH ?? join(homedir(), '.cache/firebase/emulators');
const SOURCE = `https://storage.googleapis.com/firebase-preview-drop/emulator/${FILE}`;

async function emulatorJar() {
  const jar = process.env.FIRESTORE_EMULATOR_JAR ?? join(CACHE, FILE);
  if (existsSync(jar)) return jar;
  console.log(`Downloading ${SOURCE}`);
  const response = await fetch(SOURCE);
  if (!response.ok) throw new Error(`The emulator could not be downloaded: ${response.status}`);
  mkdirSync(CACHE, { recursive: true });
  await pipeline(Readable.fromWeb(response.body), createWriteStream(`${jar}.part`));
  renameSync(`${jar}.part`, jar);
  return jar;
}

const freePort = () => new Promise((resolve) => {
  const server = createServer().listen(0, '127.0.0.1', () => {
    const { port } = server.address();
    server.close(() => resolve(port));
  });
});

async function untilReady(url, emulator) {
  for (let i = 0; i < 150; i += 1) {
    if (emulator.exitCode !== null) throw new Error('The emulator stopped. It needs Java 11 to 21.');
    if (await fetch(url).then((response) => response.ok, () => false)) return;
    await new Promise((done) => { setTimeout(done, 200); });
  }
  throw new Error('The emulator did not start.');
}

const port = await freePort();
const origin = `http://127.0.0.1:${port}`;
const emulator = spawn('java', ['-Xmx512m', '-jar', await emulatorJar(), '--host', '127.0.0.1', '--port', String(port)], { stdio: 'ignore' });
let status = 1;
try {
  await untilReady(origin, emulator);
  const tests = spawn(join(WORKER, 'node_modules/.bin/vitest'), ['run', ...process.argv.slice(2)], {
    cwd: WORKER, stdio: 'inherit', env: { ...process.env, FIRESTORE_EMULATOR: origin, WRANGLER_SEND_METRICS: 'false' },
  });
  status = await new Promise((done) => { tests.on('exit', (code) => done(code ?? 1)); });
} finally {
  emulator.kill();
}
process.exit(status);
