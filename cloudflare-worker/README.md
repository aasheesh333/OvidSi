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

`192.0.2.1` is a placeholder; the Worker answers before it is ever used. A record that is not proxied (grey cloud) never reaches the Worker.

**The record for `@` is the owner's decision.** We were told that `ovidsi.com` points at the old server today, with a grey cloud; we did not look it up. As long as that is so, the website and everything under `https://ovidsi.com/v1/` (the app, AdMob and Razorpay call it) stay with the old server. Changing the record changes what visitors of `ovidsi.com` see at once, so do it when the new website is ready. Until then everything can be tried on the `workers.dev` address, and couples' pages already work through the `*` record.

The `*` record covers `www`, `admin` and every couple's page. A name that has its own record, for example `api`, or a TXT or MX record on `mail`, is not covered by `*`.

Then open Workers Routes in the same zone. `api`, `beta` and `cdn` belong to other services, and our route `*.ovidsi.com/*` would catch them: each of their requests would count against our 100,000 a day. Do this **before the first deploy**:

1. Look at the list. A name that already has its own route there, such as `beta.ovidsi.com/*` with its own Worker, needs nothing: the more exact route wins.
2. For each of the other names, press Add route, enter `api.ovidsi.com/*` (or `beta`, `cdn`), and choose **None** as the Worker. Requests then go straight to the other service.
3. Look at the list once more after the first deploy. `wrangler.toml` cannot hold such a route, and a deploy should leave it alone, but we could not try this without the real account.

If a route is missing, the other service still works, because the Worker passes names in `PASS_THROUGH` on. It only costs us requests.

Set **Request limit failure mode** of our two routes to **Fail closed**, and look after the first deploy that it is. We believe a new route starts that way, but could not see a real account. It decides what happens when the day's 100,000 requests are used up: fail closed shows Cloudflare's own error page at once. Fail open would pass visitors on to `192.0.2.1`, where there is no server, so they would wait a long time for a fault instead of seeing one at once.

In the same dashboard, under Security, leave **Bot Fight Mode off**. It can block the app, AdMob and Razorpay, and it cannot be told to skip them.
The free plan has one rate limiting rule (Security, WAF, Rate limiting rules). It can only look at the path, counts for each visitor's address over 10 seconds, and then blocks that visitor for 10 seconds. Use it for the path `/rsvp`, for example 10 requests in 10 seconds: what it refuses never reaches the Worker, so it costs none of our requests and nothing in Firestore. It stops a hasty flood, not a patient one; see "What the free plans cannot stop" below.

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
- **Razorpay**: Account and settings, Webhooks, Add new webhook. URL `https://ovidsi.com/v1/razorpay/webhook`, the secret from step 2, and the events `order.paid`, `payment.captured`, `refund.processed` and `payment.dispute.lost`. Set payment capture to automatic.
  Live and test mode have separate keys and separate webhooks.

### 5. Database rules and indexes

From the top folder of the repository. The index file switches off the indexes nobody searches by, which saves room in the free 1 GiB, and keeps the one on `expiresAt` that the daily clean-up searches by. It asks for nothing that needs a paid plan: Firestore's own automatic deletion (TTL) does, and a file that asks for it makes this whole command fail, rules included.

```bash
npx firebase-tools@15.40.0 deploy --only firestore
```

### 6. Deploy

Build the web part first, then:

```bash
npm run deploy
```

It gathers the website, the admin panel and the art into `public/`. It stops if the website or the panel has not been built, so a deploy can never take them offline by accident, and if a file of the template engine is newer than the built `web/dist/engine.js`, so that pages are not drawn by an old engine: run `npm run build` in `web/` then. It goes by the times of the files, so after a fresh checkout it may ask for a build that was not needed. `npm run check` and `npm run dev` only warn about both.

GitHub does the same by itself on every change to `main`, or by hand from the Actions tab, after running the tests. It needs two repository secrets: `CLOUDFLARE_API_TOKEN` (made from Cloudflare's "Edit Cloudflare Workers" template) and `CLOUDFLARE_ACCOUNT_ID`.

### 7. Check that it works

1. Open `https://ovidsi.com/v1/health`. It must say `{"ok":true,"missing":[]}`. If something is not set, its name is listed, never its value.
2. Open two different invitation pages, twice each, and see that each shows its own names.
3. Send more than five replies within a minute from one phone. The page should ask to wait. Cloudflare counts these per location and only roughly. If it never asks, the free plan does not enforce these limits (we found one report each way and could not try it): nothing breaks, and the limit of 300 replies a day for each page, which is counted in Firestore, holds either way.
4. When everything works on `ovidsi.com`, set `workers_dev = false` in `wrangler.toml`, so that the trial address is closed.

5. The next day, open the Worker in the Cloudflare dashboard. Under Settings, Triggers, the cron must show twelve good runs a day, and the log of each says what it deleted. Under Metrics, look at **CPU time**: the 99th percentile should be below 10 ms, and **Errors by outcome** should show no "Exceeded CPU limit". Then open a page nobody has opened for a day and read the CPU time of that one request in the log. "Processor time" below says what we measured here and could not measure there.

## Staying on the free plans

No paid plan is needed, as long as the following stays true. The limits and the cost of each action are in `docs/ARCHITECTURE.md`, section 0. The limits were read in Cloudflare's and Firebase's documentation on 2 January 2027; everything measured was measured on one computer here, with Google's Firestore emulator, never on Cloudflare or Firebase themselves.

| Limit | How we stay inside |
| --- | --- |
| 100,000 Worker requests a day, for the whole account | Everything that can be a file is one, under `/_a/`. A page is one request, and each of its photos one more, once per phone. So a day has room for 100,000 visits to pages without photos, or 14,000 to pages with six. `beta` and `cdn` are Workers too; if they are in the same account, they share this number |
| 10 ms of processor time for each request, and for each run of the cron | See "Processor time" below |
| 50 outside calls for each request, `fetch` and the cache together | A page is 1 to 6, publishing 9. Deleting an account takes at most 31 a step, a run of the cron at most 19. Publishing can reach 43 when the address is taken from under somebody three times and Firestore stumbles at every read. Should a request ever need more than 50, it ends with "please try again", and trying again is safe |
| 1 second to start | Starting takes about 0.1 second here, half of it for drawing the sample pages. `npx wrangler check startup` measures it |
| 5 cron triggers for the account | We use one |
| 50,000 Firestore reads a day | An open page is asked about once a minute at most, in each data centre, and then only whether it has changed. Nobody reads lists that everybody shares: those are `/_a/catalog.json` and `/v1/catalog` |
| 20,000 Firestore writes | One visit in ten is written down and counts for ten (`src/guest-page.js`). A reply is two writes, publishing three |
| 20,000 Firestore deletes | Old publishing requests, counters and records of watched ads go in small steps every morning, at most 4,800 a day, and with them what a phone still wrote after its account was deleted, two accounts a run (`src/clean-up.js`) |
| 1 GiB in Firestore | 4,500 photos of 150 KB at most, which is 660 MB (`src/limits.js`, the only place for these numbers). When that is full, uploads are refused kindly and the log says "no room for more photos" |
| 10 GiB sent out of Firestore a month | A data centre keeps a photo for a week and a template's picture for a month, and a phone keeps both for a year. A page that is known in a data centre is asked for three small fields, not for all of it |
| 500 MB of logs a day for the account, kept for a week | Nothing is left out. One request is about 5 KB in Cloudflare's log, as far as we could find out, so the log fills up on about the same day the 100,000 requests do. Then Cloudflare stops writing until 00:00 UTC; nothing fails. `wrangler.toml` says how to keep less |

Two limits of our own follow from these, both in `src/limits.js`:

- A template with a layout of its own goes live only while `layout.html` and `layout.css` together are at most 30 KB. Larger ones are far from fitting the 10 ms when they are drawn for the first time after a start, and even these are a little over on the computer we measured on (table below). The engine accepts 60 KB each; the number can rise once the engine takes a layout that was read beforehand.
- `/v1/catalog` reads and rewrites every template that lives only in Firestore in one request. About 100 fit into its 10 ms; beyond that the log says "too many templates in the database", and it is time to build some of them in (`web/templates/`), where they cost nothing.

What people see when a daily limit of Firestore is reached: a page that was open before still opens, for up to 24 hours after Firestore last confirmed it. Other pages, replies, uploads and publishing say that OvidSi is full for today and when to come back, today or tomorrow after 2 pm in India (`daily_limit`), and store nothing.
When the Worker's own 100,000 requests are used up, nothing of ours runs until 00:00 UTC, which is 5:30 am in India, and Cloudflare shows its own error page. Only files under `/_a/` still arrive.
Firestore's day starts at 12:30 or 1:30 pm in India, the Worker's at 5:30 am.

### What the free plans cannot stop

- Somebody who keeps asking for addresses that do not exist, one or two a second from one place. Each is a Worker request and one Firestore read, and no free rule is slow enough to catch it without also catching guests. A day of that uses up the requests. If the dashboard shows it, block the sender under Security, WAF, Custom rules (five are free), or turn on "Under Attack Mode" for a while.
- The three limits in `wrangler.toml` (`[[ratelimits]]`) may not be enforced on the free plan. They are a bonus. What must hold is counted in Firestore: 300 replies a day for a page, 3 pages a day without an ad, 12 photos for an account.
- Cloudflare may drop a kept page or picture at any time. It is then read from Firestore again, which costs a read and nothing else.

### Processor time

Drawing a page is the heaviest thing the Worker does. It happens when a page was changed, when it has not been opened in that data centre for a day, and every six hours otherwise. The first drawing after the Worker has started is the expensive one, because its code has never run. So the Worker has the engine draw a few sample pages while it starts (`src/warm-up.js`), when there is a whole second to spend.

What one request costs, in ms of processor time: the first request after a start, then the next one. Each number is the median of 5 runs; a range gives the lowest and the highest median of the cases in that row, and "highest" the slowest single run.

| Request | First after a start | Next |
| --- | --- | --- |
| Page drawn: the four heaviest built-in templates, Hindi, every field filled, 163 to 194 KB | 6.6 to 7.1, highest 8.6 | 4.0 to 4.5 |
| The same without the sample pages at the start | 19.5 to 19.7 | 4.7 to 5.5 |
| Page drawn, English, every field filled, 110 to 141 KB | 6.0 to 7.3, highest 8.1 | 3.4 to 4.0 |
| Page drawn, short, 78 KB | 5.3 to 5.5 | 2.5 to 2.8 |
| Page from the copy kept in the data centre | 2.8 to 3.0 | 1.8 to 1.9 |
| Page that is known, asked again after a minute, unchanged | 4.8 to 4.9 | 2.7 to 2.8 |
| Address with no page | 3.6 | 1.0 |
| Page with a layout of its own, 16 KB of layout, English / Hindi | 8.6 to 9.0 / 9.4 to 10.1 | 3.3 to 4.3 |
| The same with 27 KB / 70 KB / 105 KB of layout | 11.4 to 11.6, highest 12.7 / 17.3 to 18.4 / 23.7, highest 26.7 | 4.3 / 5.2 / 6.2 |
| Reply | 4.3 | 1.7 |
| Address check, free / taken | 3.9 / 4.6 | 1.0 / 1.2 |
| Publish: first step / second step | 6.2 / 7.2 | 2.4 / 3.0 |
| Photo of 150 KB: upload / shown for the first time in a data centre | 6.1 / 4.1 | 2.9 / 2.1 |
| My pages on the website, 100 invitations | 6.9 | 3.4 |
| `/v1/catalog` read in full, 50 / 100 / 200 templates | 6.9 / 8.3 / 15.1 | 4.3 / 5.9 / 9.9 |
| Order / Razorpay's webhook / AdMob's callback with its two kinds of key | 5.0 / 6.1 / 4.6 and 7.9, highest 9.9 | 2.0 / 2.5 / 1.5 and 3.0 |
| Delete an account: a small one / 25 pages and 12 photos / each step of a very large one | 5.5 / 6.4 / 7.2, then 1.6 to 3.3 | 2.4 / 3.1 |
| One run of the cron: 400 documents deleted / nothing to delete | 4.9 to 5.8 / 4.2 to 4.5 | 1.1 to 1.8 / 1.0 to 1.1 |
| The same run when it also sweeps one / two / five deleted accounts (it sweeps two at most) | 8.2 / 9.8 to 11.0 / 11.3 to 14.5 | |
| A page of the website | 1.3 | 0.6 |
| Starting, sample pages included (limit 1,000) | 81, and 104 as `wrangler check startup` counts it | |

How this was measured, on 2 January 2027: the Worker's sources as they are here, bundled with the engine built that morning at 06:36, ran in Cloudflare's own runtime (workerd 1.20261217.1) on a shared computer (Intel Xeon 2.3 GHz, 4 cores). Google and the cache were imitated by a program next to it. The time is that of the runtime's main thread as the operating system counts it, so it includes receiving the request and sending the answer, which Cloudflare may not count. The very large account had 60 pages, 24 photos, 60 invitations, 2,000 replies and 50 publishing requests, and went in 11 steps of at most 29 outside calls.

An hour earlier the heaviest Hindi pages took 8.7 to 13.3 for the first drawing, with the same Worker, the engine as it was built the evening before and the computer busier. That engine did not yet practise Hindi while starting. So these numbers move with the engine and with the computer, by a few ms.

What this means for the 10 ms:

- Every journey with a built-in template stayed under 10 ms here, the first request after a start included. Drawing a page never took more than 8.6. The slowest single run of all was 9.9, for AdMob's callback when it is signed with the second kind of key.
- A page with a layout of its own did not: 9.4 to 12.7 for the first drawing at the sizes the Worker lets through (30 KB, `src/limits.js`), because the engine reads the whole layout again after every start. Every later request for it costs 3 to 4. Cloudflare says that a Worker may go over now and then and is ended (error 1102) only when it goes over all the time, so one slow request in a while should pass; we could not try that.
- `/v1/catalog` stays under 10 ms up to about 100 templates that live only in Firestore.
- A run of the cron that has deleted accounts to sweep is at the limit here: 9.8 to 11.0 with two of them, which is why it takes no more. Without them it is 4 to 6.

What we do not know:

- **How fast Cloudflare's computers are.** We expect them to be faster than this one, perhaps one and a half to two and a half times, which is a guess from the processors they publish. Look at CPU time after the first deploy (step 7).
- **Whether the work done while starting is ever counted against the first request.** Cloudflare's documentation gives starting its own limit of one second and says nothing else. If it were counted, the first request after every start would be over the limit.
- **What Cloudflare does with a request that goes over once.** The sentence above is all its documentation says.

The scripts for these measurements are not in the repository. After a larger change to the engine, run `npx wrangler check startup` and watch CPU time in the dashboard.

## Working on it

```bash
npm test            # all tests, in Cloudflare's own runtime, with Google's Firestore emulator (needs Java 21; downloads it once, 137 MB)
npm test -- ads     # only test/ads.test.js
npm run check       # builds everything and shows the size, without sending anything
npx wrangler check startup   # how long the Worker takes to start on this computer; Cloudflare allows one second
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
| `src/rsvp.js`, `src/photos.js`, `src/images.js` | replies and pictures |
| `src/limits.js` | the numbers that keep us inside the free plans: photos, layouts, added templates |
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
