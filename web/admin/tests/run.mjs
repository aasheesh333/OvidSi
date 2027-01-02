// Builds the panel and runs its tests next to Google's Firestore emulator with the real firestore.rules.
//   npm test [-- tests/import.test.mjs ...]   the tests, or only the files named
//   npm run shots [-- folder]                 pictures of every screen and state at 390 and 1280 wide
//   npm run serve                             the panel on http://127.0.0.1:8790 with pretend sign-in and sample data
// Nothing here leaves the machine. The emulator is the one the Worker's tests use; it needs Java 11 to 21.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';

const ADMIN = join(import.meta.dirname, '..');
const FILE = 'cloud-firestore-emulator-v1.22.0.jar';
const jar = process.env.FIRESTORE_EMULATOR_JAR ?? join(process.env.FIREBASE_EMULATORS_PATH ?? join(homedir(), '.cache/firebase/emulators'), FILE);
if (!existsSync(jar)) {
  console.error(`The Firestore emulator is not on this machine (${jar}). Run "npm test" in cloudflare-worker/ once: it downloads it.`);
  process.exit(1);
}

const freePort = () => new Promise((resolve) => {
  const server = createServer().listen(0, '127.0.0.1', () => { const { port } = server.address(); server.close(() => resolve(port)); });
});

const [mode, ...rest] = process.argv[2]?.startsWith('--') ? process.argv.slice(2) : ['', ...process.argv.slice(2)];
if (spawnSync(process.execPath, ['build.mjs'], { cwd: ADMIN, stdio: 'inherit' }).status !== 0) process.exit(1);

const origin = `http://127.0.0.1:${await freePort()}`;
const emulator = spawn('java', ['-Xmx512m', '-jar', jar, '--host', '127.0.0.1', '--port', new URL(origin).port], { stdio: 'ignore' });
let status = 1;
try {
  for (let i = 0; ; i += 1) {
    if (emulator.exitCode !== null || i > 150) throw new Error('The Firestore emulator did not start. It needs Java 11 to 21.');
    if (await fetch(origin).then((response) => response.ok, () => false)) break;
    await new Promise((done) => { setTimeout(done, 200); });
  }
  const files = rest.length ? rest : readdirSync(join(ADMIN, 'tests')).filter((name) => name.endsWith('.test.mjs')).map((name) => `tests/${name}`);
  const command = mode === '--shots' ? ['tests/support/shots.mjs', ...rest] : mode === '--serve' ? ['tests/support/serve.mjs', ...rest] : ['--test', '--test-concurrency=1', ...files];
  const run = spawn(process.execPath, command, { cwd: ADMIN, stdio: 'inherit', env: { ...process.env, FIRESTORE_EMULATOR: origin } });
  status = await new Promise((done) => { run.on('exit', (code) => done(code ?? 1)); });
} finally {
  emulator.kill();
}
process.exit(status);
