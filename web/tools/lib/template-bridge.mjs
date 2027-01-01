// Until renderPage() draws custom layouts and sceneRest() by itself, this puts them into the page it returns. Delete this
// file, and call renderPage() in template-stage.mjs directly, once page/render.js calls both.
import { normalizeDetails, normalizeTemplate } from '../../engine/index.js';
import { normalizeExtraValues } from '../../engine/schema/registry.js';
import { hostsOf } from '../../engine/details.js';
import { addDays, instantOf } from '../../engine/dates.js';
import { strings } from '../../engine/i18n.js';
import { defaultHeadline, occasionCopy } from '../../engine/occasions.js';
import { drawLayout, sceneRest } from '../../engine/layout/index.js';

function contextOf(options) {
  const { template, details, photoUrl, assetBase, mode, now = Date.now(), rsvpUrl } = options;
  const spec = { ...normalizeTemplate(template), layout: template.layout, extraFields: template.extraFields, hides: template.hides };
  const d = { ...normalizeDetails(details), extra: normalizeExtraValues(details.extra, template.extraFields) };
  const lang = options.lang ?? d.language;
  const [s, copy, hosts] = [strings(lang), occasionCopy(d.occasion, lang), hostsOf(d)];
  const names = hosts.length ? hosts.map((host) => host.name) : [copy.invitation];
  const lastDay = [d.date, ...d.events.map((event) => event.date)].sort().pop();
  return {
    d, s, copy, spec, lang, mode, hosts, names, assetBase, rsvpUrl, now, plainNames: names.join(` ${s.andWord} `), poster: mode === 'poster', canonicalUrl: '',
    headline: hosts.length ? d.headline || defaultHeadline(d.occasion, lang, d.age) : '', over: mode === 'live' && lastDay && now >= instantOf(addDays(lastDay, 1), '05:00', d.tz),
    photo: (id) => (id ? photoUrl(id) : ''), assetUrl: (id) => `${assetBase}/db/${id}`,
  };
}

export function withEngine(renderPage, options) {
  const html = renderPage(options);
  if (options.template.kind !== 'custom') return options.mode === 'poster' ? html : html.replace('</main>', () => `${sceneRest(contextOf(options))}</main>`);
  if (html.includes('id="ov-layout"')) return html;
  const drawn = drawLayout(contextOf(options));
  const end = html.indexOf(options.mode === 'poster' ? '</div></body>' : '<footer class="ov-end">');
  const start = html.indexOf('>', html.indexOf('<div class="ov-page"')) + 1;
  const stub = options.mode === 'poster' ? '' : `<div class="ov-hero" hidden></div>${drawn.html.includes('id="ov-title"') ? '' : '<h1 id="ov-title" hidden><span></span></h1>'}`;
  const body = `${html.slice(0, start)}${stub}${drawn.html}${html.slice(end)}`;
  return body.replace('</style>', () => `.ov-bg{display:none}${drawn.css}</style>`);
}
