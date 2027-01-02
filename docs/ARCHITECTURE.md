# OvidSi architecture contract

Every part of the product is built against this file. Change the contract first, then the code.

OvidSi makes invitation pages for any celebration: weddings, birthdays, parties, baby functions, housewarmings. A person fills in their details once per occasion, every template of that occasion is pre-filled, they pick one, and it goes live at `https://<slug>.ovidsi.com`.

## 0. Free plans only

The owner has decided that hosting, backend and templates run on **Cloudflare Workers Free** and **Firebase Spark**, with no card on either. No R2 and no other storage: the owner wants it simple. Nothing may need a paid plan, and nothing may fail badly when a free limit is reached. Limits as published, checked 1 January 2027:

| Cloudflare Workers Free | Firebase Spark |
| --- | --- |
| 100,000 Worker requests a day for the whole account | Firestore: 50,000 reads, 20,000 writes, 20,000 deletes a day |
| 10 ms of CPU per request, also for a cron run | Firestore: 1 GiB stored, 10 GiB sent out a month, one database |
| 50 outside calls per request, `fetch` and Cache API together | Sign-in emails a day: 1,000 verification, 150 password reset, 5 sign-in links |
| Files under `/_a/` are free and unlimited, 20,000 files, 25 MiB each | **Not available:** Cloud Storage, Cloud Functions, SMS sign-in, TTL deletes, point-in-time recovery, backups |

What follows from that:

- Art, fonts, blur images, sounds and the engine are static files under `/_a/`. They never pass through the Worker and never sit in Firestore. Templates built into the repository ship this way, catalogue included.
- A guest opening a page that is already warm costs one Worker request and no Firestore read. A cold one costs one read. A page nobody opens costs nothing. Each of its photos is one more Worker request, the first time on each phone.
- Views are an estimate: one visit in ten is written down and counts for ten. They are shown as "about 120 visits", and 0 as "not enough visits yet", never as an exact number.
- Opening the app or the account page costs a handful of reads. Nobody listens to, or downloads, the whole `templates` collection document by document.
- No TTL policies. A cron in the Worker deletes what has expired, every morning in twelve small steps. It may come late, so whoever reads a document with `expiresAt` treats an expired one as gone.
- Files live in two places only. **Built in** (templates in the repository): static files under `/_a/`, put there by a deploy. **Added later** (a template imported in the admin panel, people's photos): Firestore, one picture per document in `template_assets` and `site_photos`, read through the Worker and kept in the edge cache, so that a picture is rarely read from Firestore twice.
- Photos are made small before upload, with a limit per account that leaves room in 1 GiB. Deleting a photo, a page or an account deletes its pictures.
- When Firestore says no, a guest still sees the page from the last good copy where there is one, and otherwise a calm page that says when to come back. **The last good copy may be used for 24 hours after Firestore last confirmed the page**, the longest its daily limit can last. So a page that was taken down or deleted can come back only in a data centre that had not noticed before Firestore began to refuse, and never for longer than those 24 hours. A reply that could not be stored is never shown as sent.
- When the day's 100,000 Worker requests are used up, nothing of ours runs until 00:00 UTC (5:30 am in India): Cloudflare shows its own error page on every address. Only files under `/_a/` still arrive. We cannot make that page calmer, so what counts is not getting there.
- `api.`, `beta.` and `cdn.` get routes of their own with no Worker, so that they use none of our requests. `PASS_THROUGH` stays as the second line of defence.

What one action costs, counted with Google's emulator. Outside calls are those of the first request after a start, the most there are:

| Action | Reads | Writes | Outside calls |
| --- | --- | --- | --- |
| Guest opens a page, warm / cold | 0 / 1 | 0.1 on average | 1 / 4, and up to 2 for a counted view |
| First guest after a minute on a page that is known there: unchanged / changed | 1 small one / 2 | 0.1 on average | 4 / 5 |
| Guest replies | 3 | 2 | 4 |
| Photo seen for the first time in a data centre that week | 1 | 0 | 4 |
| Address check, free / taken | 2 / 8 to 18 | 0 | 3 / 4 to 6 |
| Publish for the first time, both steps | 13 + 2 per photo + 2 per other page | 3 | 7, then 9 |
| AdMob confirms an ad | 1 | 2 | 4 |
| Waiting for the ad, each time the app asks | 1 | 0 | 3 |
| Photo upload | 3 to 7 | 1 | 6 |
| Catalogue of added templates | 4 each half hour in each data centre that is asked; all of them after a change | 0 | 9 |
| Delete an account, one step | what it finds | what it finds | at most 31 |

## 1. Repository

| Path | What it is |
| --- | --- |
| `mobile/` | Flutter app. **Android only for now.** iOS comes later from the same code: keep the code portable, but spend no work on iOS builds, icons, entitlements or tests. Application id stays `com.aistudio.ovidsi.krmvxp`. |
| `web/engine/` | The template engine. Plain ES modules, no runtime dependencies. One renderer for the live page, the in-app preview and the admin preview. |
| `web/templates/` | Built-in catalogue: one file per family exporting template specs. |
| `web/art/` | Source of our own artwork and the baker that turns it into WebP layers. |
| `web/assets/` | Built output that is served or bundled: `art/`, `posters/`, `blur/`, `fonts/`. |
| `web/admin/` | Admin panel, served at `admin.ovidsi.com`. |
| `web/site/` | `ovidsi.com`: landing, account area (pages, guests, Pro, payments, profile), unlock (checkout), privacy, terms, refunds, contact, delete account. |
| `cloudflare-worker/` | The only backend. Serves every host above and the API. |
| `firestore.rules`, `tests/rules/` | Security rules and their tests. |
| `app/` | The old Kotlin app. Left as it was; not built upon. |

## 2. Hard rules

1. **Original work only.** No artwork, font, code, text or animation taken from another invitation site, and no competitor name anywhere, including ids. Fonts must be OFL or Apache licensed and listed in `web/assets/fonts/LICENSES.md`. No characters or logos owned by others in children's templates.
2. **No payment talk in the app.** The app never shows a price, a buy button, a checkout link or a hint to pay on a website. Allowed: "Available for OvidSi Pro accounts. Once active on your account, it unlocks here."
   This covers every page the app can open: the live page, privacy, terms, help and account deletion carry no price, no "remove signature" offer and no route to checkout. The signature on free pages is plain text, not a link. The unlock page is reached only from messages we send outside the app or by typing the address.
3. **The server decides** what is live, whether the OvidSi signature is shown, and what is unlocked. A client can ask, never declare.
4. Guest pages carry no Firebase keys, no Firestore addresses and no template source.
5. Secrets live in Worker secrets or CI secrets. Never in the repository, never in the app.
6. Respect sacred subjects: temples, arches, diyas, lotus, peacock and geometric art are fine; do not draw deities, and do not write scripture or calligraphy we cannot verify.
7. Baby shower templates and copy never mention or hint at boy or girl. A guest page never downloads a file, never asks to install anything, and never makes a phone number compulsory.
8. Reduced motion, 4.5:1 text contrast and 44 px (48 dp) targets everywhere.

## 3. Shared vocabulary

- **occasion**: `wedding` `savethedate` `engagement` `haldi` `mehendi` `sangeet` `reception` `anniversary` `birthday` `party` `garba` `babyshower` `naming` `housewarming` `pooja`
- **group** (top-level filter in the gallery): `wedding` (wedding, savethedate, engagement, haldi, mehendi, sangeet, reception, anniversary), `birthday`, `party` (party, garba), `baby` (babyshower, naming), `home` (housewarming, pooja)
- **hosts**: `couple` (two names) or `single` (one name)
- **style**: `temple` `palace` `nikah` `sikh` `south` `textile` `floral` `modern` `destination` `kids` `glam` `festive`
- **reveal**: `doors` `arch` `envelope` `curtain` `lotus` `jharokha` `diya` `scroll` (`envelope` is the wax seal)
- **ambient**: `petals` `marigold` `gold_dust` `starlight` `fireflies` `snow` `confetti` `bubbles` `none`
- **tier**: `free` or `pro`
- **language**: `en` or `hi`

## 4. Details (schema 2)

The same map is used in the fill-once profile, in an invitation and in a published site.

```
schema: 2
occasion: <occasion>      hosts: 'couple' | 'single'
name1: 1..60              first person (bride, or the birthday person, or the family name)
name2: 0..60              second person ('' when single)
hostSide: 'both' | 'first' | 'second'     'second' shows name2 first
age: int 0..120           0 means not shown
headline: 0..80           e.g. 'is turning five'; '' uses the occasion default
family1, family2: 0..120  parents or hosts
blessing: 0..220          welcome: 0..500        story: 0..800
date: 'YYYY-MM-DD'        time: 'HH:MM' (24 h)   tz: IANA, default 'Asia/Kolkata'
venueName: 0..140         venueQuery: 0..250
dressCode: 0..300         nearby: 0..300 (comma separated)
film: 0..300 (https only) hashtag: 0..40
contactName: 0..60        contactPhone: 0..20
photos: list of photo ids, max 6     cover: photo id or ''
language: 'en' | 'hi'
reveal: <reveal>
modules: { countdown, scratch, rsvp, gallery, story, nearby : bool }
events: max 12 of { title 1..80, date 'YYYY-MM-DD', time 'HH:MM' or '', venue 0..120, dress 0..60, query 0..200 }
```

Date labels are never stored. They are formatted from `date`, `time`, `tz` and `language` when shown.
Documents written by the old app (`brideName`, `weddingDateLabel`, `openingStyle`, `primaryHex` and so on) are read through `normalizeDetails()` (engine) and `Details.fromFirestore` (app). Both must accept them.

## 5. Firestore

Firebase project `ovidsi-app`, database `(default)` in `asia-south1`, standard edition, delete protection on. It replaces the project the old Kotlin app used; nothing is carried over from there.


| Path | Written by | Content |
| --- | --- | --- |
| `users/{uid}` | owner (own profile fields only), server (`proActive`, `unlockedTemplateIds`) | `userId displayName email proActive unlockedTemplateIds emailUpdates emailUpdatesAt createdAt updatedAt` |
| `users/{uid}/profile/{occasion}` | owner | Details + `updatedAt` |
| `users/{uid}/invitations/{id}` | owner; `paid` and `paidSource` by server only | Details + `userId templateId slug paid paidSource createdAt updatedAt` |
| `users/{uid}/invitations/{id}/rsvps/{rid}` | server creates; owner reads and deletes | `userId guestName attending guestCount message createdAt` |
| `published_sites/{slug}` | server only; owner reads | `userId slug liveUrl invitationId templateId template? watermark status details deployedAt views` |
| `templates/{id}` | admin | template spec (section 6) + `status: 'draft'\|'live' createdBy createdAt updatedAt` |
| `categories/{id}` | admin; anyone signed in reads live ones | a category in the registry's shape (section 11) + `status` |
| `template_assets/{id}` | admin | `mime bytes(<= 900 KB) width height createdBy createdAt` |
| `site_photos/{id}` | server | `userId mime bytes createdAt` |
| `deploy_intents/{id}` | server; owner reads | `userId invitationId needsAd rewarded transactionId createdAt expiresAt`; gone an hour after it was made |
| `counters/{what_id_day}` | server only | `userId count expiresAt`: daily limits for replies and pages without an ad |
| `orders/{orderId}` | server | `userId invitationId amount currency status paymentId createdAt updatedAt` |
| `ad_rewards/{transactionId}` | server | one document per AdMob transaction, so a callback counts once |
| `slug_tombstones/{slug}` | server | slugs of deleted accounts, never handed to anyone else |
| `config/app` | admin; anyone signed in reads | `glassAndroid: 'balanced'\|'full'`, `softWebViewHardware: string[]` |
| `admins/{uid}` | console | marks an admin |

Entitlement keys (`proActive`, `unlockedTemplateIds`, `paid`, `paidSource`) can never be created or changed by a client: a create that contains them with anything but the empty value is refused, and so is an update that touches them. `paidSource` is `razorpay`, `admin` or `apple`, so an iOS in-app purchase can be added later without a new schema.

`template` is a snapshot of the spec, stored in the site only when the template came from Firestore, so a later edit or delete in the admin panel never breaks a live page.

## 6. Template spec

Plain JSON, so a built-in template and one added in the admin panel are the same thing.

```
{
  "id": "blush_peony", "name": "Blush Peony Wax Seal", "subtitle": "one line, max 120",
  "occasions": ["wedding", "engagement"], "hosts": "couple", "style": "floral", "tier": "free", "order": 120,
  "palette": { "ink": "#6E3546", "accent": "#B78B4B", "surface": "#FBF8F3", "wash": "#C9707F", "deep": "#3A1420", "onDeep": "#FFF6EA" },
  "fonts": { "display": "great_vibes", "heading": "playfair", "upper": false, "scale": 1.45 },
  "art": {
    "layers": [ { "src": "blush_peony/back.webp", "depth": 0.15, "anim": "none" }, { "src": "blush_peony/front.webp", "depth": 0.5, "anim": "sway" } ],
    "tint": "", "tintOpacity": 0
  },
  "nameBox": { "x": 50, "y": 48, "w": 62 },
  "card": "ivory", "reveal": "envelope", "ambient": "petals",
  "defaults": { "blessing": "", "welcome": "", "dressCode": "", "nearby": "", "events": [ { "title": "", "dayOffset": -1, "time": "10:30", "venue": "", "dress": "" } ] }
}
```

- The hero canvas is **390 x 560** design units. Layers are baked at 780 x 1120. `nameBox` is in percent of the hero: centre x, centre y, width.
- Also possible, and explained in section 11: `specVersion`, `kind`, `layout`, `needs`, `extraFields`, `hides`. After `normalizeTemplate` all of them are there; `layout` only when `kind` is `custom`.
- `occasions` may name a category from the database. Such an id is kept as it is.
- A scene needs 1 to 8 layers. A custom template can do without.
- `fonts.display` and `fonts.heading` are keys of `web/engine/fonts.js`.
- `card`: `ivory` (light glass cards, dark ink) or `night` (dark glass cards, light ink).
- `art.layers[].src` is relative to `<assetBase>/art/`, or `db:<assetId>` for an image uploaded in the admin panel.
- `layers[].anim`: `none` `sway` `float` `glow` `twinkle` `drift`.
- Old ids keep working through `web/templates/aliases.js`.
- Per template the build makes `posters/<id>.webp` (hero without names, 780 x 1120, aim 90 KB) and `blur/<id>.webp` (48 x 69, the blurred backdrop, scaled up when shown).

## 7. Engine API (`web/engine/index.js`)

```
renderPage({ template, details, slug, watermark, mode, assetBase, nonce, lang, photoUrl, assetUrl, rsvpUrl, canonicalUrl, ogImage, categories, now }) -> string   full HTML document
   mode: 'live' | 'preview' (talks to the host app) | 'poster' (hero only, no names, no motion)
   photoUrl: (photoId) => url; assetUrl: (assetId) => url, for layers written as db:<assetId>
   categories: documents of categories/{id}; only the one of this invitation is needed
warmUp()                                   a server calls it once at the top level of its module, see below
normalizeDetails(raw, registry?) -> Details    accepts schema 2 and old documents
normalizeTemplate(raw) -> spec             accepts schema 2 and old documents, fills gaps, never throws
validateTemplate(spec, registry?) -> string[]  human-readable problems, [] when fine
templateProblems(spec, registry?) -> [{ message, fix }]   the same, with what to do about it apart
resolveTemplate(id, extra = []) -> spec    follows aliases
CATALOG -> spec[]                          built-in templates in order
OCCASIONS, GROUPS, STYLES, REVEALS, AMBIENTS, FONTS -> vocabulary with English and Hindi labels
sampleDetails(occasion, template, now?, registry?) -> Details   fictional names, a date about a year ahead
REGISTRY, createRegistry(documents) -> registry   the built-in categories, or those with the live ones of the database over them (section 11.1)
   .categories .groups .fields .formGroups .has(id) .category(id) .form(id, hosts, options) .copy(id, lang) .headline(id, lang, age) .sections(id) .sample(id, options) .requiredMissing(details, id, template)
FIELDS, FORM_GROUPS, EXTRA_LIMITS; validateCategory, normalizeCategory; validateExtraFields, normalizeExtraFields; validateExtraValues, normalizeExtraValues, extraValue
compileLayout, drawLayout, sceneRest; SLOTS, LISTS, CONDITIONS, WORDS, COMPONENTS, VARIABLES   custom layouts (section 11.3)
```

**Time.** A Worker has 10 ms of CPU for a request, and the first page after a start costs several times as much as the next one. `warmUp()` draws a few sample pages while the server starts, where it does not count. So the Worker calls it once, outside of any request. The samples are filled once in Hindi and once in English, because each script takes its own way through the engine. Inside the engine, what is slow is done once: one clock per time zone, the paths of the entrances, and the last six layouts. A layout is read anew after every start of the server, which takes longer the larger it is (section 11.3).

The preview page posts JSON strings to `window.OvidSiHost.postMessage(...)` (Flutter JavaScriptChannel) or, in an iframe, to `parent.postMessage`: `{type:'ready'}`, `{type:'opened'}`, `{type:'scrolled', y}`. The host can call `window.OvidSi.replay()` and `window.OvidSi.setSafeArea(top, bottom)`.

Builds (`npm run build` in `web/`):
- `web/dist/engine.js` ES module for the Worker and the admin panel
- `mobile/assets/engine/engine.js` minified IIFE, global `OvidSiEngine`; `mobile/assets/engine/preview.html` loads it and waits for `OvidSiEngine.mount(payload)`
- `web/engine/schema/*.schema.json` and the tables in `docs/TEMPLATES.md`
- `mobile/assets/catalog.json` (the Worker's build also serves it as `/_a/catalog.json`, section 11.6), `mobile/assets/posters/`, `mobile/assets/blur/`, `mobile/assets/engine/art/`, `mobile/assets/engine/fonts/`, `mobile/assets/fonts/` (TTF for native text)

## 8. Worker

Hosts: `ovidsi.com` and `www` (site, with the API under `/v1/`), `admin.` (admin panel, same API), everything else a slug. `api.ovidsi.com` (a server at OVH), `beta.ovidsi.com` (Worker `ovid-web`) and `cdn.ovidsi.com` (Worker `ovid-cdn`) belong to other services of the owner: requests to names in `PASS_THROUGH` are passed on untouched, and nothing of ours may use them. Reserved slugs are listed once in `cloudflare-worker/src/reserved.js`. On `*.workers.dev` the same things answer under `/`, `/admin/`, `/v1/`, `/s/<slug>/` so it can be tried before DNS.

Auth: `Authorization: Bearer <Firebase ID token>`. Errors: `{ "error": { "code": "slug_taken", "message": "..." } }`. Any endpoint may answer `503 daily_limit`: a free amount of the day is used up and nothing was stored. Its message can be shown as it is; what the person typed must stay on their screen, and trying again by itself is useless before `retry-after`. `503 unavailable` is a short fault: try again in a moment. A `429` without our JSON comes from Cloudflare itself: treat it like `daily_limit`.

| Method and path | Who | Does |
| --- | --- | --- |
| `GET /v1/slug/:slug` | user | `{ slug, available, mine, reason?, suggestions[] }` |
| `POST /v1/deploy/intent` `{invitationId}` | user | checks slug, template tier and ownership. `{ intentId, needsAd, watermark, slug }`, or `pro_required`, `slug_taken`, `template_too_large` |
| `POST /v1/deploy` `{intentId, adWatched?}` | user | publishes. `200 {slug, url, watermark}` or `202 {status:'waiting_for_reward'}` |
| `POST /v1/undeploy` `{slug}` | user | takes the page down |
| `GET /v1/ads/ssv` | AdMob | verifies the signature, marks the intent rewarded |
| `POST /v1/photos` (body: image) | user | `{ id }`; max 150 KB each, 6 per invitation, 12 per account, 4,500 in all. `409 too_many_photos` has a message to show. The numbers live in `cloudflare-worker/src/limits.js` |
| `GET /v1/photos/:id` | anyone with the id | the image |
| `DELETE /v1/photos/:id` | owner | |
| `POST /v1/orders` `{invitationId}` | user, from the website only | Razorpay order |
| `POST /v1/payments/verify` | user, website only | verifies the signature, unlocks |
| `POST /v1/razorpay/webhook` | Razorpay | verifies, unlocks, idempotent |
| `POST /v1/account/delete` | user | deletes pages, photos, RSVPs, profile and, last, the sign-in. A large account goes in steps: `503 not_finished` means call again at once, until `200 {deleted:true}` |
| `GET /v1/me/pages` | user, website | the user's invitations, for the unlock page. `views` is an estimate |
| `GET /v1/me/account` | user, website | `{ displayName, email, pro, unlockedTemplateIds, emailUpdates }` |
| `GET /v1/me/orders` | user, website | the user's own payments: `{ orderId, invitationId, pageName, amount, currency, status, paymentId, createdAt }[]` |
| `GET /v1/me/pages/:invitationId/rsvps` | user, website | the guests of one of the user's own pages |
| `GET /v1/site-config` | website | public Firebase web config, Razorpay key id, price |
| `GET /v1/catalog` | anyone | templates and categories added in the admin panel, section 11.6 |
| `GET /v1/assets/:id` | anyone | an image uploaded in the admin panel (`template_assets`), long cache |
| `GET /v1/health` | anyone | `{ ok, missing: [names of unset secrets] }`, never values |
| slug host `GET /` | guests | the page |
| slug host `POST /rsvp` | guests | stores an RSVP under the owner's invitation |

Free page rule: free template, signature on, one rewarded ad, always opt-in with the reward stated. If no ad can be shown (no fill, offline SDK, consent refused), publishing still works: the client sends `adUnavailable: true`, the server allows it up to 3 times a day per account. `AD_VERIFICATION` is `client` while test ad units are in use (they send no server callback) and `ssv` in production. Editing a page that earned its reward within 24 hours needs no new ad.

More rules for the Worker:

- Publishing is one atomic Firestore `commit` with preconditions. A new slug is created with `exists: false`. HTTP 409 means either `ALREADY_EXISTS` (final) or `ABORTED` (retry): branch on `error.status`.
- A couple's page is shown for at most 60 seconds without asking Firestore, and for at most 24 hours when Firestore refuses (section 0). The cache key always contains the slug. A cached page holds a nonce placeholder, replaced on every response. After the 60 seconds only three small fields are read, to see whether the page has changed; an unchanged page is not read in full or drawn again for six hours.
- A template with a layout of its own goes live only while `layout.html` and `layout.css` together are at most 30 KB (`template_too_large`; the number is in `cloudflare-worker/src/limits.js`). Above that the first drawing does not fit into 10 ms; the Worker's README has the measurements.
- Pictures never change under their id. A data centre keeps a photo for 7 days and a template's picture for 30. A deleted photo is gone at once where its owner is, and after 7 days at the latest elsewhere, for somebody who still knows its id.
- Every morning from 08:00 to 08:55 UTC a cron deletes expired `deploy_intents` and `counters`.
- Static assets never answer on a slug host except under `/_a/`.
- AdMob: the signature covers the percent-decoded query; check `ad_unit`; `custom_data` is the intent id. Valid but unwanted callbacks get 200.
- Razorpay: integer paise from the server's own price, signature over the raw body, fulfilment keyed on the order, unknown events get 200.
- `APP_CHECK` is `off`, `monitor` or `enforce` (header `X-Firebase-AppCheck`).
- RSVP: strict size limits, a honeypot field, a rate limit per visitor and a daily limit per page.

Pro: `invitation.paid`, or `user.proActive`, or the template id in `unlockedTemplateIds`. Then any template, no signature, no ad.

## 8b. Website account area

The website is the second place, next to the Android app, where a person manages what is theirs. Same Firebase account, same data.

`/account` (signed in with email or Google) has: **My pages** (poster, name, address, live or draft, copy link, share, open, take down and put back), **Guests** of each page (counts, list, download as CSV made in the browser), **Pro** (which pages and designs are Pro, what it gives, start the unlock for one page), **Payments** (every order with date, amount, status and receipt number, printable receipt), **Profile** (name, email updates on or off, password reset, sign out, sign out everywhere if possible, delete account). Creating and editing an invitation stays in the Android app; the page says so plainly.

The team that builds `web/site/` also adds the `/v1/me/account`, `/v1/me/orders`, `/v1/me/pages/:id/rsvps` and `/v1/site-config` endpoints to the Worker, with tests: owner only, no data of others, no price or key beyond what the browser needs.

`/account` and `/unlock` are never linked from pages the app opens (hard rule 2).

## 9. Flutter app

`mobile/lib/`: `core/` (theme, motion, glass, widgets, env), `data/` (models, repositories, api), `features/<auth|shell|gallery|studio|preview|publish|pages|account>/`.

- `package:material_ui` is the Material library in this Flutter version; most UI is our own glass kit on `package:flutter/widgets.dart`.
- Riverpod for state, go_router for navigation. Every repository is an interface with a Firestore version and an in-memory demo version. `--dart-define=DEMO=true` runs the demo version for tests and screenshots; release builds refuse it.
- Look: the approved design (`design/`), which is Liquid Glass: smoked, clear, amber, ivory and well tones; springs `drop` (damping ratio 0.58, stiffness 326) and `sheet` (damping ratio 0.86, stiffness 100); each screen takes its light from the chosen artwork.
- Glass has three tiers. **Lens** (our refraction shader, `ImageFilter.isShaderFilterSupported`): only on floating controls such as the tab bar and round buttons. **Frost** (one shared blur, tint, painted rim and highlights): cards, sheets, lists, and everything when the lens is off. **Solid**: high contrast, or "Off" in the app's own setting. Account has "Glass effects": Full, Balanced, Off. The default is Full on iOS and `config/app.glassAndroid` on Android (Balanced until measured on real phones).
- At most two independent backdrop reads per screen. Never a backdrop filter over the WebView. One WebView at a time.
- No portrait lock: every screen works from 320 px wide phones to unfolded foldables and tablets, and keeps what was typed when the window changes size.
- On iOS, templates the account cannot use are not listed at all (`showLockedTemplates` is false there), and no wording about Pro appears unless Pro is active.
- Versions: Flutter 3.50.4, minSdk 24, targetSdk 36. Packages are pinned in `pubspec.yaml`.
- Share text ends with "Opens in your browser. Nothing to install."

## 10. Built-in catalogue (53 original templates)

`F` free, `P` pro. Every one has its own composition; a recolour does not count as a template.

| Family | Templates (occasion, reveal) |
| --- | --- |
| `sacred` | Sacred Mandir Classic F (wedding, doors) · Sacred Mandir Signature P (wedding, arch) · Sacred Mandir Royale P (wedding, curtain) · Kailash Divine Union P (wedding, arch) · Vrindavan Peacock Flute P (wedding, lotus) · Mangal Ganpati Utsav F (wedding, diya) · Deepmala Dwar F (wedding, doors) |
| `palace` | Marigold Jharokha F (wedding, jharokha) · Maharaja Velvet Darbar P (wedding, doors) · Pink City Haveli Royale P (wedding, jharokha) · Rajwadi Darbar Gold P (wedding, scroll) · Chandni Mahal P (wedding, reception; arch) · Swagat Jhoomar P (reception, curtain) |
| `nikah` | Emerald Noor Nikah F (wedding, doors) · Shahi Zardozi Walima P (reception, wedding; curtain) · Nizam Pearl & Crescent P (wedding, envelope) · Girih Mehrab F (wedding, arch) · Golden Sarovar Heritage P (wedding, doors) · Chinar Valley Heritage P (wedding, jharokha) |
| `regional` | Temple Border Silk P (wedding, arch) · Swarna Mandapam Classic F (wedding, diya) · Mor Bangdi Silk P (wedding, curtain) · Alpona Crimson Heritage F (wedding, lotus) · Bandhani Royal Utsav P (wedding, curtain) · Pulli Vaasal F (wedding, doors) |
| `floral` | Blush Peony Wax Seal F (wedding, envelope) · Atelier Botanical Couture P (wedding, envelope) · Pastel Botanical Soiree F (engagement, wedding; lotus) · White Rose Chapel Vows P (wedding, doors) · Editorial Ivory Monogram F (wedding, savethedate; envelope) · Do Dhaage P (wedding, engagement; scroll) |
| `journey` | Udaipur Lakeside Resort P (wedding, curtain) · Himalayan Mist Estate F (wedding, arch) · Goa Palms Sunset Vows P (wedding, curtain) · Genda Phool Haldi Utsav F (haldi, curtain) · Hathphool F (mehendi, arch) · Starry Night Sangeet Gala P (sangeet, curtain) · Lifafa Roka F (engagement, envelope) |
| `birthday` | Pehla Tara F (first birthday, curtain) · Gubbara Gali F (kids, doors) · Jungle Jamboree P (kids, curtain) · Chanda Rocket P (kids, arch) · Samundar Party P (kids, lotus) · Golden Hour P (milestone, envelope) · Disco Raat F (adult, curtain) |
| `moments` | Chevron Lift P (party, doors) · Neon Nukkad F (party, curtain) · Garbo Taal F (garba, diya) · Jhoola Kamal F (babyshower, lotus) · Palna Chandni F (naming, jharokha) · Naya Dwar F (housewarming, doors) · Kalash Katha P (pooja, diya) · Pachees Pachaas P (anniversary, envelope) |

## 11. Template platform

Goal: any person or AI agent can make a new template from one guide, `docs/TEMPLATES.md`, without touching the app, the engine or the server. What a user typed in the app or on the website shows up in that template by itself. A new kind of celebration can be added the same way.

### 11.1 One registry for categories and fields

`web/engine/schema/categories.json` and `web/engine/schema/fields.json` are the only place where categories and form fields are defined. The engine, the Flutter form, the admin panel, the Worker's checks, the JSON Schema and the tables in `docs/TEMPLATES.md` all come from them (the build writes them into `mobile/assets/catalog.json`). No second list anywhere; a test fails when one appears.

Field: `{ id, group, type, max, label:{en,hi}, hint, example, slot }`. `type`: `text longtext number date time phone url choice toggle photo photos events`. `group` is the form section: `people when venue guests photos events extras`.

Category (the contract's "occasion"): `{ id, group, label:{en,hi}, icon, hosts:[...], order, form:{ required:[fieldId], optional:[fieldId], labels:{fieldId:{en,hi}}, hints:{fieldId} }, copy:{en:{...},hi:{...}}, sections:[...], eventSuggestions:[...], sample:{...} }`.

Groups (the tabs in the gallery): `wedding birthday party baby home other`. Added to the built-in categories: `invitation` in group `other`, a general invitation for anything without its own category (title, host, date, place, message).

Optional keys beyond that. Field: `hosts` (asked only with this number of names), `switchFor` (the field a switch belongs to), `path`, `component`, `options` or `optionsFrom`, `item` (the parts of an event), `addLabel`. `hint` is the line under a field, `example` the text inside an empty one. Category: `uses` (shared words it starts from); in `form` also `titles examples options suggested addEvent startOff variants`; in `copy` also `headlineWithAge`. `schema/category.schema.json` describes them all. In `catalog.json` every category is written out in full.

A missing category reads as `wedding`. One that nobody knows, for example because it was deleted, keeps its id, and its page is a general `invitation`.

New categories come from Firestore `categories/{id}` (admin writes, signed-in users read, same shape plus `status`). The app, the engine and the Worker merge them over the built-in ones, so a new category needs no app update. An app that does not know a category's group shows it under `other`.

### 11.2 What a template says about fields

Added to the spec of section 6, all optional:

- `needs: [fieldId]` must be filled before this template can go live, beyond what the category requires.
- `extraFields: [{ key, type, label:{en,hi}, hint, max, required, options }]`, at most 8, for something only this design asks ("Return gift note", "Kitty theme"). Types `text longtext number date time url choice toggle`. The app and the website draw these inputs by themselves. Values are stored in `details.extra[key]` (strings, numbers, booleans; at most 20 keys) and kept when the user changes template, so the next template with the same key is already filled.
- `hides: [{ field, why }]` the only way to leave out something the user filled in. The hours of the page stay those of the host: a template that hides the time or the plan moves neither the countdown nor the day the page stops taking replies.

`needs` and `hides` cannot name a switch, and `hides` cannot name `name1`, `name2` or `date`. With more than 20 answers in `details.extra`, those the template asks for stay. A baby shower template must not say or hint at boy or girl; a naming ceremony may.

### 11.3 Two kinds of template

- `kind: "scene"` (default): art layers, colours, fonts, name box. The engine draws the page. Best choice for almost everything; cannot break. What no section shows, such as the answers to `extraFields`, a contact name without a number or a thirteenth place nearby, stands in plain cards at the end.
- `kind: "custom"`: the author also writes the page: `layout: { html, css }` (at most 60 KB each), for a completely different structure. The same data comes in through slots and ready components. Entrance, ambient effect, RSVP, signature, security headers and preview stay with the engine.

Slots, always escaped: `{{name1}}`, `{{names}}`, `{{date.long}}`, `{{venueName}}`, `{{extra.returnGift}}`; `{{#if story}}…{{else}}…{{/if}}`; `{{#each events}}{{title}} {{time}}{{/each}}`; `{{t.rsvp}}` for interface words in the page language. Components: `<ov-names>` `<ov-countdown>` `<ov-scratch-date>` `<ov-calendar-button>` `<ov-map-button>` `<ov-events>` `<ov-gallery>` `<ov-photo>` `<ov-film>` `<ov-rsvp>` `<ov-contact>` `<ov-art>` `<ov-rest>`. `<ov-rest>` draws every filled field the layout did not use; if a layout has neither a slot nor a component for a field and no `<ov-rest>`, the engine adds it at the end. A user's detail is never lost.

A custom layout has no script, no event attributes, no `style` attribute, no iframe, object, form or link element, no outside address, and its CSS applies only inside its own root. The engine cleans it on import and again when it renders. The OvidSi signature on free pages is drawn outside that root and cannot be hidden. So that no layout can stop a phone or the server: at most 40,000 px high, 4,000 elements, 4,000 shapes drawn by `<use>`, 4 blurs in one value. The engine accepts 60 KB for each file, but the Worker puts a page live only while both together are at most 30 KB (section 8), because it reads and draws them inside one request of 10 ms.

### 11.4 Making one

```
node web/tools/template.mjs new <id> --category party --kind scene|custom     a folder that already works
node web/tools/template.mjs check <folder>                                     every rule, in plain words
node web/tools/template.mjs preview <folder>                                   pictures: poster, closed, open, full; long names, Hindi, empty, full
node web/tools/template.mjs pack <folder>                                      one file: <id>.zip
```

The folder: `template.json`, `art/*.webp`, and for custom `layout.html` and `layout.css`. `check` puts a marker in every field of every category the template supports and fails when a marker is missing from the page and not listed in `hides`. The packed zip goes into the admin panel (Templates, Import: drop the zip), and nowhere else. A zip made by hand from the same folder works too, also when the files sit one folder deep. The browser opens the zip, makes the pictures WebP and small enough, and shows the check in plain words, then a live preview; then save as draft or make live. Saving writes the spec to `templates/{id}` and each picture to `template_assets`; the app and the website show it within about half an hour (section 11.6), with no deploy and no app update. Importing the same id again is a new version: pages already published keep the version they were published with, and its pictures stay until no page uses them.

Allowed in the zip: `template.json`, `art/` with WebP, PNG or JPEG, `layout.html`, `layout.css`. Limits: 20 MB as a zip, 12 pictures, each at most 900 KB after conversion; the pictures a template uses at most 176 KB together for a scene and 400 KB for a custom one. The panel gets there by compressing; `check` names the picture to save again. Anything else (scripts, fonts, video, sound) is refused by name with the reason; a film comes in through the film link field. Names with `..`, absolute paths and zips that unpack to more than 60 MB are refused.

 It can also be added to `web/templates/` to ship built in.

`web/engine/schema/template.schema.json` describes the format for editors and agents. `docs/TEMPLATES.md` is the complete guide; its tables are written by the build.

### 11.5 Versions

`specVersion: 1`. The engine keeps reading every older version. Field ids and slot names are never renamed or reused. A new field type is added to the app first and to templates after; an app that does not know a type shows it as text.

### 11.6 Where clients get the catalogue

Nobody reads the `templates` or `categories` collection as a list, except the admin panel. There are two lists, and every client puts the second over the first: same id, the second wins.

| Address | What | Costs |
| --- | --- | --- |
| `/_a/catalog.json` on every host | The built-in catalogue: `{ version, templates, occasions, groups, styles, reveals, ambients, formGroups, fields, categories, categoryGroups, fonts, aliases }`. The same file as `mobile/assets/catalog.json`, which the app carries inside | nothing: a static file |
| `GET /v1/catalog`, no sign-in | What was added in the admin panel and is live: `{ version, templates, categories }`. `templates` are specs of section 6 with section 11.2, without `layout`; `categories` are categories of section 11.1. No drafts, no dates, nothing about who made them | one Worker request |

- `version` is an opaque text that differs when something changed. Ask once when the gallery opens, at most every half hour, and keep the last answer on the device for the times there is none.
- A change in the panel arrives within 35 minutes. The panel reads Firestore itself and shows it at once.
- The answer is made in one request of 10 ms, and about 100 templates fit. Beyond that the Worker's log says so, and some of them belong in `web/templates/`.
- A template with `kind: "custom"` needs its `layout` for a preview: read the one document `templates/{id}` when somebody opens it, not before. The live page does not need the client for this.
- Whoever saves a template or a category sets `updatedAt`. Without it the change is noticed only after a day.
