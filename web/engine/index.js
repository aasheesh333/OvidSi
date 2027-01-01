// The engine's public face (contract section 7). Plain ES modules; dist/engine.js is the same thing in one file.

/**
 * renderPage(options) -> string, one complete HTML document. Nothing is loaded from any host but the ones given here.
 *
 *   template     spec of any accepted shape; null gives a page with the fallback picture
 *   details      Details, or a document of the old app
 *   mode         'live' (default), 'preview' (reports to the host app) or 'poster' (the picture alone, 390 x 560)
 *   slug         names the guest's saved reply on their own phone
 *   watermark    false hides the "Made with OvidSi" line; true by default
 *   assetBase    address of the folder that holds art/, blur/ and fonts/; '.' when empty
 *   nonce        8 to 128 base64 characters, put on every style and script element
 *   lang         'en' or 'hi'; the details decide when it is missing
 *   photoUrl     (photoId) => address; without it no photos are shown
 *   assetUrl     (assetId) => address of a picture uploaded in the admin panel (layers written as db:<id>)
 *   rsvpUrl      where replies are sent; a live page without it has no reply form
 *   canonicalUrl, ogImage   https addresses for the link preview
 *   now          epoch milliseconds, for tests. The morning after the last function a live page drops the
 *                reply form, the gold foil and the calendar button, and thanks its guests.
 *
 * Replies are sent as JSON { replyId, guestName, attending, guestCount, message }; a reply that is tried again keeps
 * its replyId. Any 2xx is success; 429 asks to wait a minute; 403, 404 and 410 say replies are closed; anything else
 * keeps the text and asks to try again.
 *
 * In preview mode the page sends JSON strings to window.OvidSiHost.postMessage, or to the parent window of an iframe:
 * {type:'ready'}, {type:'opened', openMs}, {type:'scrolled', y}. In every mode window.OvidSi offers replay(), open(),
 * setSafeArea(top, bottom) and dispose(), and #open at the end of the address skips the entrance.
 */
export { renderPage } from './page/render.js';

/** normalizeDetails(raw) -> Details. Accepts schema 2 and old documents, never throws. DETAIL_LIMITS: longest texts. */
export { normalizeDetails, DETAIL_LIMITS } from './details.js';

/**
 * normalizeTemplate(raw) -> spec. Accepts schema 2 and old documents, fills gaps, never throws.
 * validateTemplate(spec) -> string[], problems in plain words; [] when the spec is fine.
 * nameBox may also carry h (height in percent, 30), depth (as for a layer) and
 * tone ('dark' ink or 'light' onDeep names; light on night cards unless given).
 */
export { normalizeTemplate, validateTemplate } from './template.js';

/** CATALOG: built-in specs in order. resolveTemplate(id, extra = []) -> spec or null; extra wins, then ids, then old ids. */
export { CATALOG, resolveTemplate } from './catalog.js';

/** sampleDetails(occasion, template, now?) -> Details of fictional people, about a year ahead. */
export { sampleDetails } from './sample.js';

/** Lists of { id, label, ... } for pickers. Labels are { en, hi }; icons are Lucide names. */
export { OCCASIONS, GROUPS, STYLES, REVEALS, AMBIENTS } from './vocabulary.js';

/** FONTS: key -> { family, stack, category, weights, upperOk, baseScale, devanagariFallback, files, nativeFiles }. */
export { FONTS } from './fonts.js';
