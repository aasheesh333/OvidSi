// Finding the template of an invitation, and of a page that is already live.

import { normalizeTemplate, REGISTRY, resolveTemplate, validateTemplate } from './engine.js';
import { ApiError } from './http.js';
import { LAYOUT } from './limits.js';

const encoder = new TextEncoder();
/** How much there is to read of a template's own layout, in bytes; 0 for a template the engine draws by itself. */
export const layoutBytes = ({ layout } = {}) => encoder.encode(`${layout?.html ?? ''}${layout?.css ?? ''}`).length;

/** Refuses a design whose layout cannot be read and drawn inside one request (limits.js). */
export function requireSmallLayout(spec) {
  if (layoutBytes(spec) > LAYOUT.bytes) throw new ApiError(422, 'template_too_large', 'This design is too large to open quickly for your guests. Please choose another.');
}

// The engine writes "max": 0 for a question that has no length, such as a switch, and its check then reads that as a
// length given by mistake. So the check gets such a question as its author wrote it, without a length.
const asWritten = ({ max, ...question }) => (max ? { ...question, max } : question);

// Whether the last few templates passed the check, by the moment each was saved. Both steps of going live read the
// same one, and checking a layout is the slow part of it.
const VERDICTS = new Map();
const REMEMBERED = 8;

/**
 * A template from the database as the engine cleaned it, or null when something is wrong with it. Whoever saved the
 * document, the Worker reads it as a stranger's: only this form is used, stored with a page or sent to anybody.
 * registry: the categories known here. Others the template names are no fault: they may be in the database, or gone.
 * A layout that is too large to go live is refused with the error the app shows.
 */
export function storedTemplate(doc, registry = REGISTRY) {
  const spec = normalizeTemplate({ ...doc.data, id: doc.id });
  // Checking a layout takes longer the larger it is, so one that is too large is refused before it is read.
  requireSmallLayout(spec);
  const known = spec.occasions.filter((id) => registry.has(id));
  const saved = `${doc.name} ${doc.updateTime} ${known}`;
  if (!VERDICTS.has(saved)) {
    const [problem] = validateTemplate({ ...spec, occasions: known.length ? known : [registry.category().id], extraFields: spec.extraFields.map(asWritten) }, registry);
    if (problem) console.error('template', doc.id, 'is not used:', problem);
    VERDICTS.set(saved, !problem);
    if (VERDICTS.size > REMEMBERED) VERDICTS.delete(VERDICTS.keys().next().value);
  }
  return VERDICTS.get(saved) ? spec : null;
}

/**
 * doc: the template made in the admin panel with this id, or null. live: the page published before, or null.
 * { spec, snapshot }: snapshot is stored with the page when the template is not built in. null when there is none.
 */
export function chooseTemplate({ id, doc, live, registry }) {
  const stored = doc && (doc.data.status ?? 'live') === 'live' ? storedTemplate(doc, registry) : null;
  if (stored) return { spec: stored, snapshot: stored };
  const builtIn = resolveTemplate(id);
  if (builtIn) return { spec: builtIn };
  // Taken out of the gallery since; whoever has a live page with it can still edit that page.
  const kept = live?.data.templateId === id && live.data.template ? normalizeTemplate(live.data.template) : null;
  return kept && { spec: kept, snapshot: kept };
}

/** Ids of the pictures in template_assets a template shows, each once. */
export const assetsOf = (spec) => [...new Set(spec.art.layers.filter(({ src }) => src.startsWith('db:')).map(({ src }) => src.slice(3)))];

/** The template of a published page, old or new. A page of the old app also carried its own colours. */
export const templateOf = (site) => (site.template ? normalizeTemplate(site.template) : resolveTemplate(site.templateId) ?? normalizeTemplate({ ...site, id: site.templateId }));

/** 'pro' or 'free' for a published page. Needs only its templateId and template.tier. */
export const tierOf = ({ templateId, template }) => template?.tier ?? resolveTemplate(templateId)?.tier ?? 'free';
