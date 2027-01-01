// Small helpers for plain JSON.

export const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
export const list = (value) => (Array.isArray(value) ? value : []);

/** The first entry for each key, in one pass. */
export function uniqueBy(items, keyOf) {
  const seen = new Set();
  return items.filter((item) => !seen.has(keyOf(item)) && seen.add(keyOf(item)));
}

/** over on top of base. Objects are merged, everything else is replaced. */
export function merge(base, over) {
  const result = { ...base };
  for (const [key, value] of Object.entries(over ?? {})) {
    result[key] = isObject(value) && isObject(result[key]) ? merge(result[key], value) : value;
  }
  return result;
}

/** The object without its undefined values. */
export const compact = (object) => Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined));

/** The registry is shared by everything that runs, so nobody may change it in place. */
export function freeze(value) {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) Object.values(Object.freeze(value)).forEach(freeze);
  return value;
}
