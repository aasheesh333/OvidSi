# Demo data for the emulators

Fills the Firestore and Auth emulators on your own computer with three accounts, their invitations, replies, two live
pages, two admin templates and `config/app`. It refuses any address that is not on this computer and any project id that
does not start with `demo-`, so it can never touch the real database.

You need Node 22 and Java 21. In one terminal, from the repository root:

```
cd tests/rules
npm ci
npm run emulators
```

In a second terminal, from the repository root:

```
node tools/seed/seed.mjs
```

| Sign in with | Password | What it shows |
| --- | --- | --- |
| `host@example.com` | `demo-only` | free account: a live wedding page with replies, and a birthday draft |
| `pro@example.com` | `demo-only` | Pro account with a page without the signature |
| `admin@example.com` | `demo-only` | admin, through `admins/demo-admin` |

Running it again puts the same documents back. Stopping the emulators removes everything.
