// Finding the template of an invitation, and of a page that is already live.

import { normalizeTemplate, resolveTemplate } from './engine.js';

/**
 * doc: the template made in the admin panel with this id, or null. live: the page published before, or null.
 * { spec, snapshot }: snapshot is stored with the page when the template is not built in. null when there is none.
 */
export function chooseTemplate({ id, doc, live }) {
  if (doc && (doc.data.status ?? 'live') === 'live') {
    const spec = normalizeTemplate({ ...doc.data, id });
    return { spec, snapshot: spec };
  }
  const builtIn = resolveTemplate(id);
  if (builtIn) return { spec: builtIn };
  // Taken out of the gallery since; whoever has a live page with it can still edit that page.
  const kept = live?.data.templateId === id && live.data.template;
  return kept ? { spec: normalizeTemplate(kept), snapshot: kept } : null;
}

const encoder = new TextEncoder();
/** How much there is to read of a template's own layout, in bytes; 0 for a template the engine draws by itself. */
export const layoutBytes = ({ layout } = {}) => encoder.encode(`${layout?.html ?? ''}${layout?.css ?? ''}`).length;

/** The template of a published page, old or new. A page of the old app also carried its own colours. */
export const templateOf = (site) => (site.template ? normalizeTemplate(site.template) : resolveTemplate(site.templateId) ?? normalizeTemplate({ ...site, id: site.templateId }));
