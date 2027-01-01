// Fills the local Firestore and Auth emulators with demo data. It cannot reach a real project:
// both addresses must be on this computer, and the project id must start with "demo-".
//
//   node tools/seed/seed.mjs

import { readFileSync } from 'node:fs';
import { CATALOG, sampleDetails } from '../../web/engine/index.js';

const config = JSON.parse(readFileSync(new URL('../../firebase.json', import.meta.url), 'utf8'));
const { firestore: { database }, emulators } = config;
const project = process.env.GCLOUD_PROJECT ?? 'demo-ovidsi';
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST ?? `127.0.0.1:${emulators.firestore.port}`;
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? `127.0.0.1:${emulators.auth.port}`;
const PASSWORD = 'demo-only';

for (const host of [firestoreHost, authHost]) {
  if (!/^(127\.0\.0\.1|localhost):\d+$/.test(host)) stop(`"${host}" is not an emulator on this computer.`);
}
if (!project.startsWith('demo-')) stop(`The project id "${project}" must start with "demo-".`);

function stop(message) {
  console.error(message);
  process.exit(1);
}

async function post(url, body) {
  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    stop(`Nothing answers at ${new URL(url).host}. Start the emulators first: see tools/seed/README.md.`);
  }
  if (!response.ok) stop(`${url} answered ${response.status}: ${await response.text()}`);
  return response.json();
}

// --- Documents ---

const DAY = 86_400_000;
const ago = (days) => new Date(Date.now() - days * DAY);
const stamps = (days) => ({ createdAt: ago(days + 5), updatedAt: ago(days) });
const builtIn = (occasion, tier) => CATALOG.find((spec) => spec.occasions.includes(occasion) && (!tier || spec.tier === tier)) ?? CATALOG[0];

const HOST = { uid: 'demo-host', email: 'host@example.com', name: 'Demo Host', pro: false };
const PRO = { uid: 'demo-pro', email: 'pro@example.com', name: 'Demo Pro', pro: true };
const ADMIN = { uid: 'demo-admin', email: 'admin@example.com', name: 'Demo Admin', pro: false };
const PEOPLE = [HOST, PRO, ADMIN];

const account = ({ uid, email, name, pro }) => ({
  userId: uid, displayName: name, email, proActive: pro, unlockedTemplateIds: [], ...stamps(10),
});

const invitation = (uid, occasion, template, { slug, paid = false }) => ({
  ...sampleDetails(occasion, template), userId: uid, templateId: template.id, slug, paid, paidSource: paid ? 'admin' : '', ...stamps(3),
});

const site = ({ userId, templateId, slug, paid, createdAt, updatedAt, paidSource, ...details }, invitationId) => ({
  userId, slug, liveUrl: `https://${slug}.ovidsi.com`, invitationId, templateId, watermark: !paid, status: 'live', details,
  deployedAt: updatedAt, views: 42,
});

const REPLIES = [
  ['Kavita Rao', true, 2, 'So happy for you both. See you there.'],
  ['अमित वर्मा', true, 4, 'हार्दिक शुभकामनाएँ'],
  ['Farah Khan', false, 1, 'Travelling that week, sending all my love.'],
];

const templates = () => {
  const [first, second] = CATALOG;
  return {
    'templates/demo_live': { ...first, id: 'demo_live', name: 'Demo live template', order: 9000, status: 'live' },
    'templates/demo_draft': { ...second, id: 'demo_draft', name: 'Demo draft template', order: 9001, status: 'draft' },
  };
};

function documents() {
  const wedding = invitation(HOST.uid, 'wedding', builtIn('wedding', 'free'), { slug: 'demo-wedding' });
  const birthday = invitation(HOST.uid, 'birthday', builtIn('birthday'), { slug: '' });
  const reception = invitation(PRO.uid, 'reception', builtIn('reception', 'pro'), { slug: 'demo-reception', paid: true });
  const made = { createdBy: ADMIN.uid, ...stamps(1) };
  return {
    [`admins/${ADMIN.uid}`]: {},
    'config/app': { glassAndroid: 'balanced', softWebViewHardware: [] },
    ...Object.fromEntries(PEOPLE.map((person) => [`users/${person.uid}`, account(person)])),
    [`users/${HOST.uid}/profile/wedding`]: { ...sampleDetails('wedding', builtIn('wedding')), updatedAt: ago(3) },
    [`users/${HOST.uid}/profile/birthday`]: { ...sampleDetails('birthday', builtIn('birthday')), updatedAt: ago(2) },
    [`users/${HOST.uid}/invitations/demo-wedding`]: wedding,
    [`users/${HOST.uid}/invitations/demo-birthday`]: birthday,
    [`users/${PRO.uid}/invitations/demo-reception`]: reception,
    ...Object.fromEntries(REPLIES.map(([guestName, attending, guestCount, message], i) => [
      `users/${HOST.uid}/invitations/demo-wedding/rsvps/demo-${i + 1}`,
      { userId: HOST.uid, guestName, attending, guestCount, message, createdAt: ago(i) },
    ])),
    'published_sites/demo-wedding': site(wedding, 'demo-wedding'),
    'published_sites/demo-reception': site(reception, 'demo-reception'),
    ...Object.fromEntries(Object.entries(templates()).map(([path, data]) => [path, { ...data, ...made }])),
  };
}

// --- Writing ---

function encode(value) {
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  switch (typeof value) {
    case 'string': return { stringValue: value };
    case 'boolean': return { booleanValue: value };
    case 'number': return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
    default: return { mapValue: { fields: encodeFields(value) } };
  }
}
const encodeFields = (data) => Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encode(value)]));

const root = `projects/${project}/databases/${database}/documents`;
const data = documents();

await post(`http://${authHost}/identitytoolkit.googleapis.com/v1/projects/${project}/accounts:batchDelete`, {
  localIds: PEOPLE.map(({ uid }) => uid), force: true,
});
for (const { uid, email, name } of PEOPLE) {
  await post(`http://${authHost}/identitytoolkit.googleapis.com/v1/projects/${project}/accounts`, {
    localId: uid, email, password: PASSWORD, displayName: name, emailVerified: true,
  });
}
await post(`http://${firestoreHost}/v1/${root}:commit`, {
  writes: Object.entries(data).map(([path, fields]) => ({ update: { name: `${root}/${path}`, fields: encodeFields(fields) } })),
});

console.log(`Wrote ${Object.keys(data).length} documents to ${project}/${database}.`);
console.log(`Sign in with ${PEOPLE.map(({ email }) => email).join(', ')}. The password is "${PASSWORD}".`);
