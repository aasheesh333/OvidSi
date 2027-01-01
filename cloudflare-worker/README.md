# OvidSi Worker

The only server of OvidSi. It runs on Cloudflare's **Workers Free** plan and Firebase's free **Spark** plan, with no card on either; "Staying on the free plans" below says how. One Cloudflare Worker answers for every address:

| Address | What it serves |
| --- | --- |
| `ovidsi.com`, `www.ovidsi.com` | the website, from `web/site/dist` |
| `admin.ovidsi.com` | the admin panel, from `web/admin/dist` |
| `ovidsi.com/v1/...` | the API, also on `admin.ovidsi.com/v1/...` |
| `api.ovidsi.com`, `beta.ovidsi.com`, `cdn.ovidsi.com` | not ours: other services use them. Names in `PASS_THROUGH` are passed on untouched. Add a name there, and to `src/reserved.js`, before giving it to anything else |
| `<name>.ovidsi.com` | one invitation page, and `POST /rsvp` for its guests |
| `/_a/...` on every address | art, posters and fonts from `web/assets`, the built-in catalogue (`/_a/catalog.json`) and the website's scripts, styles and pictures. Cloudflare answers these without the Worker, free and without a daily limit |

Before DNS is ready the same things answer on the `workers.dev` address: `/`, `/admin/`, `/v1/...` and `/s/<name>/`.

The full rules are in `docs/ARCHITECTURE.md`, section 8.

## Setting it up, step by step

### 1. DNS and routes (once)

In the Cloudflare dashboard, open `ovidsi.com`, then DNS, then Records. Two records are needed. Both must be **Proxied** (orange cloud).

| Type | Name | Content |
| --- | --- | --- |
| A | `@` | `192.0.2.1` |
| A | `*` | `192.0.2.1` |

`192.0.2.1` is a placeholder; the Worker answers before it is ever used. A record that is not proxied (grey cloud) never reaches the Worker, so change the one for `@` if it is grey.
The `*` record covers `www`, `admin` and every couple's page. A name that has its own record, for example `api`, or a TXT or MX record on `mail`, is not covered by `*`.

Then open Workers Routes in the same zone. `api`, `beta` and `cdn` belong to other services, and our route `*.ovidsi.com/*` would catch them: each of their requests would count against our 100,000 a day. Do this **before the first deploy**:

1. Look at the list. A name that already has its own route there, such as `beta.ovidsi.com/*` with its own Worker, needs nothing: the more exact route wins.
2. For each of the other names, press Add route, enter `api.ovidsi.com/*` (or `beta`, `cdn`), and choose **None** as the Worker. Requests then go straight to the other service.
3. Look at the list once more after the first deploy. `wrangler.toml` cannot hold such a route, and a deploy should leave it alone, but we could not try this without the real account.

If a route is missing, the other service still works, because the Worker passes names in `PASS_THROUGH` on. It only costs us requests.

Leave **Request limit failure mode** of our two routes at **Fail closed**, which is how Cloudflare makes them. Fail open would send visitors to `192.0.2.1`, where there is no server, so they would wait a long time for a fault instead of seeing one at once.

In the same dashboard, under Security, leave **Bot Fight Mode off**. It can block the app, AdMob and Razorpay, and it cannot be told to skip them.
The free plan has one rate limiting rule. Use it for the path `/rsvp`, for example 10 requests in 10 seconds: what it refuses does not count as a Worker request.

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
| `FIREBASE_PROJECT_NUMBER` | set | Needed for App Check. Firebase console, Project settings, General, Project number |
| `FIREBASE_APP_IDS` | set | Optional. App ids allowed by App Check, separated by commas. Empty allows every app of the project |
| `FIREBASE_WEB_API_KEY`, `FIREBASE_WEB_APP_ID` | set | The web app of the same project, for signing in on the website. Every visitor can see them; that is how Firebase works |
| `APP_CHECK` | `off` | `off`, `monitor` (only writes a line in the log) or `enforce` (refuses calls that do not come from our app). Go through `monitor` first |
| `AD_VERIFICATION` | `client` | `client` believes the app that an ad was watched; right while Google's test ads are in use, because they send no callback. **Set to `ssv` before launch**: then only AdMob's own callback counts |
| `ADMOB_AD_UNITS` | empty | The real rewarded ad units, separated by commas, for example `ca-app-pub-123/456, ca-app-pub-123/789`. Needed for `ssv` |
| `PRO_PRICE_PAISE` | `14900` | The price of Pro in paise. 14900 is 149 rupees. Whole number, at least 100 |
| `COUNT_VIEWS` | `on` | `off` stops counting page views. One visit in ten is written down and counts for ten, so the number is an estimate |

### 4. Callbacks from Google and Razorpay

- **AdMob**: open the rewarded ad unit, Advanced settings, Server-side verification, and enter `https://ovidsi.com/v1/ads/ssv`. "Verify URL" must succeed.
- **Razorpay**: Account and settings, Webhooks, Add new webhook. URL `https://ovidsi.com/v1/razorpay/webhook`, the secret from step 2, and the events `order.paid`, `payment.captured` and `refund.processed`. Set payment capture to automatic.
  Live and test mode have separate keys and separate webhooks.

### 5. Database rules and indexes

From the top folder of the repository. Without it the daily clean-up cannot find what has expired.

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

5. The next day, open the Worker in the Cloudflare dashboard. Under Settings, Triggers, the cron must show twelve good runs a day, and the log of each says what it deleted. Under Metrics, look at **CPU time**: the 99th percentile should be below 10 ms, see below.

## Staying on the free plans

No paid plan is needed, as long as the following stays true. The limits and the cost of each action are in `docs/ARCHITECTURE.md`, section 0.

| Limit | How we stay inside |
| --- | --- |
| 100,000 Worker requests a day | Everything that can be a file is one, under `/_a/`. A page is one request, and each of its photos one more, once per phone. So a day has room for 100,000 visits to pages without photos, or 14,000 to pages with six |
| 50,000 Firestore reads | An open page is asked for once a minute at most, in each data centre. Nobody reads lists that everybody shares: those are `/_a/catalog.json` and `/v1/catalog` |
| 20,000 Firestore writes | Ten visits are one write (`src/guest-page.js`) |
| 20,000 Firestore deletes | Old publishing requests and counters go in small steps every morning, at most 4,800 a day (`src/clean-up.js`) |
| 1 GiB in Firestore | 4,500 photos of 150 KB at most, which is 660 MB (`src/limits.js`, the only place for these numbers). When that is full, uploads are refused kindly and the log says "no room for more photos" |
| 10 GiB sent out of Firestore a month | A data centre keeps a photo for a week and a template's picture for a month |
| 50 outside calls for each request | The most is 43: publishing, when the address is taken from under somebody three times and Firestore stumbles at every step. Deleting an account takes at most 29 a step |
| 10 ms of processor time for each request | See below |
| 500 MB of logs a day, kept for a week | Our estimate is 2 to 4 KB for each request, which is 400 MB at most, so none are left out. Beyond the limit Cloudflare stops writing for the day; nothing fails |

What people see when a daily limit is reached: a page that was open before still opens, for up to 24 hours. Other pages, replies, uploads and publishing say that OvidSi is full for today and when to come back (`daily_limit`), and store nothing.
Firestore's day starts at 12:30 or 1:30 pm in India, the Worker's at 5:30 am.

### Processor time

Drawing a page is the heaviest thing the Worker does. It happens when a page was changed, when it has not been opened in that data centre for a day, and every six hours otherwise. To keep it short, the Worker draws a few sample pages while it starts (`src/warm-up.js`), when there is a whole second to spend.

MEASUREMENTS

The computer used for this is a shared one. We expect Cloudflare's to be faster, but could not measure there: look at CPU time after the first deploy. Cloudflare lets a single request go over now and then, and ends requests (error 1102) only when it happens all the time.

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
| `src/guest-page.js`, `src/page-cache.js`, `src/screens.js` | what guests see, and the last good copy |
| `src/rsvp.js`, `src/photos.js`, `src/images.js`, `src/limits.js` | replies, pictures and how many of them |
| `src/catalog.js` | the templates and categories added in the admin panel, in one answer |
| `src/clean-up.js` | what has expired, and the daily job that deletes it |
| `src/warm-up.js` | draws sample pages while the Worker starts |
| `src/rewards.js`, `src/admob.js` | the ad callback and its signature |
| `src/payments.js`, `src/razorpay.js` | orders, unlocking, refunds |
| `src/account.js`, `src/my-pages.js`, `src/my-account.js`, `src/site-config.js`, `src/health.js` | deleting an account, the account area of the website, the health check |
| `src/static.js` | the website and the admin panel |
| `src/google/`, `src/auth/`, `src/store.js`, `src/counters.js` | Firestore, sign-in and daily limits |
| `src/engine.js` | the only import of the template engine |

### For the website and the admin panel

- Scripts and styles must be files; inline `<script>` is refused. Inline styles are fine. Firebase may be bundled or loaded from `https://www.gstatic.com/firebasejs/`.
- The panel must use relative addresses (`./app.js`), because on the trial address it lives under `/admin/`.
- `/privacy` finds `privacy.html` or `privacy/index.html`. The checkout page must be `/unlock`: only there is Razorpay allowed to load.
- To show a template, the panel puts `preview.html` in an iframe and sends it the template with `postMessage`. That page may run inline script, but has no access to the panel, to storage or to the network apart from pictures and fonts.
