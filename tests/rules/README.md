# Tests of the Firestore rules

They check `firestore.rules` in the Firestore emulator, on the database named in `firebase.json`. Nothing leaves this
computer: the project id starts with `demo-`, so no login is needed and no real project can be reached.

You need Node 20 or newer and **Java 21**. firebase-tools is pinned to 15.40.0 because version 16 needs Java 25.

```
cd tests/rules
npm ci
npm test
```

The first run downloads the emulator (about 140 MB) to `~/.cache/firebase/emulators`. After that `npm test` takes well
under a minute. Port 8085 must be free.

To run one file while changing the rules, keep the emulators open in one terminal and use a second one:

```
npm run emulators
node --test --test-force-exit cases/details.test.js
```

The emulators pick up changes to `firestore.rules` by themselves. That works for the `(default)` database only: should
`firebase.json` ever name another one, restart them after every edit.

| File | What it proves |
| --- | --- |
| `cases/access.test.js` | every path and operation, for signed out, owner, another user, an unverified admin address, and both kinds of admin |
| `cases/entitlements.test.js` | nobody unlocks Pro, marks an invitation paid, writes in another name or forges an admin; old documents move to the new shape |
| `cases/details.test.js` | shape, types and sizes of Details |
| `cases/admin.test.js` | template specs, categories, uploaded pictures and `config/app` |
| `cases/engine.test.js` | whatever `web/engine` produces, including every built-in template and category, can be stored |
| `cases/budget.test.js` | the heaviest writes of a user stay below 800 of the 1,000 expressions a request may use, those of an admin below 900. `npm run measure` prints the numbers |

## Publishing the rules

```
npx firebase login
npx firebase --config ../../firebase.json --project ovidsi-app deploy --only firestore
```

This also sends `firestore.indexes.json`. Run `npm test` first.
