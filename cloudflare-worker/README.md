# OvidSi Worker

The only server of OvidSi. One Cloudflare Worker answers for every address:

| Address | What it serves |
| --- | --- |
| `ovidsi.com`, `www.ovidsi.com` | the website, from `web/site/dist` |
| `admin.ovidsi.com` | the admin panel, from `web/admin/dist` |
| `ovidsi.com/v1/...` | the API, also on `admin.ovidsi.com/v1/...` |
| `api.ovidsi.com`, `beta.ovidsi.com`, `cdn.ovidsi.com` | not ours: other services use them. Names in `PASS_THROUGH` are passed on untouched. Add a name there, and to `src/reserved.js`, before giving it to anything else |
| `<name>.ovidsi.com` | one invitation page, and `POST /rsvp` for its guests |
| `/_a/...` on every address | art, posters and fonts, from `web/assets` |

Before DNS is ready the same things answer on the `workers.dev` address: `/`, `/admin/`, `/v1/...` and `/s/<name>/`.

The full rules are in `docs/ARCHITECTURE.md`, section 8.

## Setting it up, step by step

### 1. DNS (once)

In the Cloudflare dashboard, open `ovidsi.com`, then DNS, then Records. Two records are needed. Both must be **Proxied** (orange cloud).

| Type | Name | Content |
| --- | --- | --- |
| A | `@` | `192.0.2.1` |
| A | `*` | `192.0.2.1` |

`192.0.2.1` is a placeholder; the Worker answers before it is ever used. The `*` record covers `www`, `admin`, `api` and every couple's page.
A name that has its own record, for example a TXT or MX record on `mail`, is no longer covered by `*`.

In the same dashboard, under Security, leave **Bot Fight Mode off**. It can block the app, AdMob and Razorpay, and it cannot be told to skip them.

### 2. Secrets

Run these in the `cloudflare-worker` folder. Each one asks for the value; nothing is written to a file.

```bash
npm ci
npx wrangler login
npx wrangler secret put FIREBASE_CLIENT_EMAIL
npx wrangler secret put FIREBASE_PRIVATE_KEY
npx wrangler secret put RAZORPAY_KEY_ID
npx wrangler secret put RAZORPAY_KEY_SECRET
npx wrangler secret put RAZORPAY_WEBHOOK_SECRET
```

| Secret | What it is and where to find it |
| --- | --- |
| `FIREBASE_CLIENT_EMAIL` | `client_email` in the service account file. Firebase console, Project settings, Service accounts, Generate new private key |
| `FIREBASE_PRIVATE_KEY` | `private_key` from the same file, pasted as it is, with the `\n` in it |
| `RAZORPAY_KEY_ID` | Razorpay dashboard, Account and settings, API keys. Starts with `rzp_test_` or `rzp_live_` |
| `RAZORPAY_KEY_SECRET` | Shown once, next to the key id |
| `RAZORPAY_WEBHOOK_SECRET` | A long random text you make up. Enter the same text in Razorpay when adding the webhook (step 4) |
| `RAZORPAY_WEBHOOK_SECRET_PREVIOUS` | Optional. While changing the webhook secret, put the old one here for a day |

The service account needs two roles in Google Cloud IAM: **Cloud Datastore User** (read and write the database) and **Firebase Authentication Admin** (remove a sign-in when somebody deletes their account). The standard Firebase Admin SDK account has both.

### 3. Settings that are not secret

These are in `wrangler.toml` under `[vars]`. Change them there and deploy.

| Variable | Now | Meaning |
| --- | --- | --- |
| `ROOT_DOMAIN` | `ovidsi.com` | The domain everything lives under |
| `FIREBASE_PROJECT_ID` | set | The Firebase project |
| `FIRESTORE_DATABASE_ID` | set | The named database in it |
| `FIREBASE_PROJECT_NUMBER` | empty | Needed for App Check. Firebase console, Project settings, General, Project number |
| `FIREBASE_APP_IDS` | empty | Optional. App ids allowed by App Check, separated by commas. Empty allows every app of the project |
| `APP_CHECK` | `off` | `off`, `monitor` (only writes a line in the log) or `enforce` (refuses calls that do not come from our app). Go through `monitor` first |
| `AD_VERIFICATION` | `client` | `client` believes the app that an ad was watched; right while Google's test ads are in use, because they send no callback. **Set to `ssv` before launch**: then only AdMob's own callback counts |
| `ADMOB_AD_UNITS` | empty | The real rewarded ad units, separated by commas, for example `ca-app-pub-123/456, ca-app-pub-123/789`. Needed for `ssv` |
| `PRO_PRICE_PAISE` | `14900` | The price of Pro in paise. 14900 is 149 rupees. Whole number, at least 100 |
| `COUNT_VIEWS` | `on` | `off` stops counting page views. Each counted view is one database write |

### 4. Callbacks from Google and Razorpay

- **AdMob**: open the rewarded ad unit, Advanced settings, Server-side verification, and enter `https://ovidsi.com/v1/ads/ssv`. "Verify URL" must succeed.
- **Razorpay**: Account and settings, Webhooks, Add new webhook. URL `https://ovidsi.com/v1/razorpay/webhook`, the secret from step 2, and the events `order.paid`, `payment.captured` and `refund.processed`. Set payment capture to automatic.
  Live and test mode have separate keys and separate webhooks.

### 5. Database rules and clean-up

From the top folder of the repository. This also sets the automatic removal of old publishing requests and daily counters.

```bash
npx firebase-tools@15.40.0 deploy --only firestore
```

### 6. Deploy

Build the web part first, then:

```bash
npm run deploy
```

It gathers the website, the admin panel and the art into `public/`, and stops if the website or the panel has not been built, so a deploy can never take them offline by accident.

GitHub does the same by itself on every change to `main`, or by hand from the Actions tab, after running the tests. It needs two repository secrets: `CLOUDFLARE_API_TOKEN` (made from Cloudflare's "Edit Cloudflare Workers" template) and `CLOUDFLARE_ACCOUNT_ID`.

### 7. Check that it works

1. Open `https://ovidsi.com/v1/health`. It must say `{"ok":true,"missing":[]}`. If something is not set, its name is listed, never its value.
2. Open two different invitation pages, twice each, and see that each shows its own names.
3. Send more than five replies within a minute from one phone. The page should ask to wait. Cloudflare counts these per location and only roughly.
4. When everything works on `ovidsi.com`, set `workers_dev = false` in `wrangler.toml`, so that the trial address is closed.

The Workers Paid plan is recommended. The free plan allows 10 ms of computing and 50 outside calls per request; drawing a page for the first time and deleting a large account can come close to both.

## Working on it

```bash
npm test            # all tests, in Cloudflare's own runtime, with Google's Firestore emulator (needs Java 21; downloads it once, 137 MB)
npm test -- ads     # only test/ads.test.js
npm run check       # builds everything and shows the size, without sending anything
npm run dev         # runs on http://localhost:8787
```

Nothing in the tests talks to Google, AdMob, Razorpay or Cloudflare. They use the built engine in `web/dist/engine.js`, or a small stand-in when it is not there; `FAKE_ENGINE=1 npm test` asks for the stand-in.

For `npm run dev`, secrets go into a file called `.dev.vars` in this folder, one `NAME=value` per line. Git ignores it.

### Where things are

| File | Does |
| --- | --- |
| `src/index.js`, `src/hosts.js`, `src/api.js` | which address and which path goes where, and what must be true first |
| `src/publish.js` | going live, moving and taking down a page |
| `src/slugs.js`, `src/reserved.js` | which addresses are allowed and free |
| `src/details.js`, `src/templates.js`, `src/entitlement.js` | the checks before a page goes live |
| `src/guest-page.js`, `src/page-cache.js`, `src/screens.js` | what guests see |
| `src/rsvp.js`, `src/photos.js`, `src/images.js` | replies and pictures |
| `src/rewards.js`, `src/admob.js` | the ad callback and its signature |
| `src/payments.js`, `src/razorpay.js` | orders, unlocking, refunds |
| `src/account.js`, `src/my-pages.js`, `src/health.js` | deleting an account, the unlock page's list, the health check |
| `src/static.js` | the website and the admin panel |
| `src/google/`, `src/auth/`, `src/store.js`, `src/counters.js` | Firestore, sign-in and daily limits |
| `src/engine.js` | the only import of the template engine |

### For the website and the admin panel

- Scripts and styles must be files; inline `<script>` is refused. Inline styles are fine. Firebase may be bundled or loaded from `https://www.gstatic.com/firebasejs/`.
- The panel must use relative addresses (`./app.js`), because on the trial address it lives under `/admin/`.
- `/privacy` finds `privacy.html` or `privacy/index.html`. The checkout page must be `/unlock`: only there is Razorpay allowed to load.
- To show a template, the panel puts `preview.html` in an iframe and sends it the template with `postMessage`. That page may run inline script, but has no access to the panel, to storage or to the network apart from pictures and fonts.
