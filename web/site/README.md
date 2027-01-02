# ovidsi.com

The website: home, the account area, the page where one invitation is made Pro, and the legal pages. Plain HTML, CSS and a little JavaScript, built with esbuild. No framework.

```
npm ci
npm run build              needs web/dist/engine.js: run "npm ci && npm run build" in web/ first
npm run build -- --strict  fails while owner.json still has a gap the law asks for
npm test                   Chromium with a pretend API, Google sign-in and Razorpay; nothing leaves the machine
npm run shots -- <folder>  pictures of every page and state at 390 and 1280 wide
npm run serve              the built site on http://localhost:8788 with the pretend API
```

`dist/*.html` is answered by the Worker. `dist/_a/site/` holds scripts, styles and pictures with a hash in their names; Cloudflare serves them without the Worker.

## What the owner fills in

`owner.json` holds what only the owner can say: business name, address, contact and grievance contact, GST number if there is one, the city whose courts decide, the date of the legal texts, the days a buyer has for a refund and the years payment records are kept. Nothing is guessed. An empty value is marked in yellow on the page and listed by the build. Build with `--strict` before going live.

## Pages

| Address | What | Layout |
| --- | --- | --- |
| `/` | what OvidSi is, three steps, occasions, samples | full |
| `/samples/<name>` | a whole invitation drawn by the engine from our own artwork | the engine's |
| `/account` | pages, guests, Pro, payments, profile | signed in |
| `/unlock` | make one page Pro: sign in, choose, see what changes, pay, receipt | signed in |
| `/refunds` | payments and refunds | full |
| `/privacy` `/terms` `/contact` `/help` `/delete-account` | opened by the app | bare |

## The rule that must not break

The app opens the bare pages. Google Play does not allow a way from the app to a payment outside Google Play, so these pages link only to each other and show no price, no offer and no address of `/unlock`, `/account` or `/refunds`. `test/store-rules.test.mjs` walks every state of these pages, follows every link and fails when one leads out. The home page shows no price either.

## Settings

Nothing is configured here. The pages that sign in ask the Worker for `GET /v1/site-config` (public Firebase web settings, Razorpay key id, price). While that is empty, they say that the feature is not available yet.

## Where things are

- `src/pages/` one file per page, `src/layout.js` the frame around them, `src/designs.js` our designs with names set in them as the engine sets them
- `src/client/` the scripts: one per page, shared parts in `lib/`
- `src/styles/` the style sheets: `base.css` has the colours, the glass and the two springs of the app
- `test/support/world.mjs` the pretend API, Google and Razorpay
