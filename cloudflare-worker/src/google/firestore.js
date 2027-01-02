// The small part of Firestore's REST API this Worker needs. Requests made here bypass the security rules.

import { decodeFields, encode, encodeFields } from './values.js';

const ATTEMPTS = 5;
const wait = (attempt) => new Promise((done) => { setTimeout(done, 2 ** attempt * 40 + Math.random() * 60); });
const isPathSegment = (value) => typeof value === 'string' && value !== '' && !value.includes('/') && value !== '.' && value !== '..' && !/^__.*__$/.test(value);

export class FirestoreError extends Error {
  constructor(http, status, message) {
    super(`firestore ${http} ${status}: ${message}`);
    Object.assign(this, { http, status });
  }
}

/** True when a commit failed because a document was not as expected: read again and decide again. */
export const isConflict = (error) => error instanceof FirestoreError && ['ALREADY_EXISTS', 'FAILED_PRECONDITION', 'NOT_FOUND', 'ABORTED'].includes(error.status);

/** True when a free amount is used up. Trying again soon does not help. */
export const isOverLimit = (error) => error instanceof FirestoreError && (error.http === 429 || error.status === 'RESOURCE_EXHAUSTED');

const toDoc = ({ name, fields = {}, updateTime }) => ({ name, id: name.slice(name.lastIndexOf('/') + 1), data: decodeFields(fields), updateTime });

export class Firestore {
  /** token: () => Promise<string>. origin is only changed for the emulator. */
  constructor({ projectId, databaseId, token, origin = 'https://firestore.googleapis.com' }) {
    this.root = `projects/${projectId}/databases/${databaseId}/documents`;
    this.base = `${origin}/v1/`;
    this.token = token;
  }

  name(...segments) {
    if (!segments.every(isPathSegment)) throw new Error('not a document path');
    return `${this.root}/${segments.join('/')}`;
  }

  async #post(path, body) {
    const response = await fetch(this.base + path, {
      method: 'POST',
      headers: { authorization: `Bearer ${await this.token()}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const answer = await response.json().catch(() => ({}));
    if (response.ok) return answer;
    const { status = 'UNKNOWN', message = '' } = [answer].flat()[0]?.error ?? {};
    throw new FirestoreError(response.status, status, message);
  }

  /** Reads are safe to repeat, so a passing outage is tried once more. */
  async #read(path, body) {
    try {
      return await this.#post(path, body);
    } catch (error) {
      if (error instanceof FirestoreError && error.http < 500) throw error;
      await wait(0);
      return this.#post(path, body);
    }
  }

  /** Documents in the order asked for, null where there is none. All are read at one instant. fields: only these. */
  async getAll(names, fields) {
    if (!names.length) return [];
    const rows = await this.#read(`${this.root}:batchGet`, { documents: [...new Set(names)], ...(fields && { mask: { fieldPaths: fields } }) });
    const found = new Map(rows.filter((row) => row.found).map((row) => [row.found.name, toDoc(row.found)]));
    return names.map((name) => found.get(name) ?? null);
  }

  async get(name, fields) {
    return (await this.getAll([name], fields))[0];
  }

  #structured({ from, where = {}, before = {}, fields, limit, after, newest }) {
    const filter = (values, op) => Object.entries(values).map(([fieldPath, value]) => ({ fieldFilter: { field: { fieldPath }, op, value: encode(value) } }));
    const filters = [...filter(where, 'EQUAL'), ...filter(before, 'LESS_THAN')];
    return {
      from: [from ? { collectionId: from } : { allDescendants: true }],
      ...(filters.length && { where: { compositeFilter: { op: 'AND', filters } } }),
      ...(fields && { select: { fields: fields.map((fieldPath) => ({ fieldPath })) } }),
      ...(limit && { limit }),
      ...(after && { orderBy: [{ field: { fieldPath: '__name__' } }], startAt: { values: [{ referenceValue: after }], before: false } }),
      ...(newest && { orderBy: [{ field: { fieldPath: newest }, direction: 'DESCENDING' }] }),
    };
  }

  /**
   * One filter per field and one order at most, so no manual index is ever needed. under: parent document; without from,
   * everything below it. where: equal values. before: smaller values, in a query with nothing else. after: continue behind
   * this document. newest: the field to sort by, latest first; documents without it are left out.
   */
  async query({ under = this.root, ...query }) {
    const rows = await this.#read(`${under}:runQuery`, { structuredQuery: this.#structured(query) });
    return rows.filter((row) => row.document).map((row) => toDoc(row.document));
  }

  async count(query) {
    const [row] = await this.#read(`${this.root}:runAggregationQuery`, {
      structuredAggregationQuery: { structuredQuery: this.#structured(query), aggregations: [{ alias: 'n', count: {} }] },
    });
    return Number(row.result.aggregateFields.n.integerValue);
  }

  /** All writes or none. ABORTED means another writer was in the way; every other answer is final. */
  async commit(writes) {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await this.#post(`${this.root}:commit`, { writes });
      } catch (error) {
        if (error.status !== 'ABORTED' || attempt >= ATTEMPTS - 1) throw error;
        await wait(attempt);
      }
    }
  }
}

const field = (key) => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) ? key : `\`${key.replace(/[\\`]/g, '\\$&')}\``);

/** Fails with ALREADY_EXISTS when the document is there. */
export const create = (name, data) => ({ update: { name, fields: encodeFields(data) }, currentDocument: { exists: false } });

/** Replaces a document, as long as it has not changed since it was read. */
export const replace = (doc, data) => ({ update: { name: doc.name, fields: encodeFields(data) }, currentDocument: { updateTime: doc.updateTime } });

/** Changes only the given fields. With a document read earlier it must be unchanged; with a name it must exist. */
export const patch = (target, data) => ({
  update: { name: target.name ?? target, fields: encodeFields(data) },
  updateMask: { fieldPaths: Object.keys(data).map(field) },
  currentDocument: target.updateTime ? { updateTime: target.updateTime } : { exists: true },
});

export const remove = (target) => ({ delete: target.name ?? target, ...(target.updateTime && { currentDocument: { updateTime: target.updateTime } }) });

/** Writes nothing: the commit goes through only while this document is as it was read. Not counted as a write. */
export const unchanged = (doc) => ({ verify: doc.name, currentDocument: { updateTime: doc.updateTime } });

/** Writes a document whether or not it is there already. */
export const put = (name, data) => ({ update: { name, fields: encodeFields(data) } });

/** Adds to a number. data is set as well, and the document is made when it is missing. */
export const increment = (name, key, data = {}, by = 1) => ({
  update: { name, fields: encodeFields(data) },
  updateMask: { fieldPaths: Object.keys(data).map(field) },
  updateTransforms: [{ fieldPath: field(key), increment: { integerValue: String(by) } }],
});
