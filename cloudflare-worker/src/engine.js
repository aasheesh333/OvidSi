// The only place that knows where the built template engine lives.

export {
  renderPage, warmUp, normalizeDetails, normalizeTemplate, validateTemplate, resolveTemplate, DETAIL_LIMITS, OCCASIONS, REVEALS,
  FIELDS, REGISTRY, createRegistry, normalizeCategory, validateCategory, normalizeExtraValues, validateExtraValues,
} from '../../web/dist/engine.js';
