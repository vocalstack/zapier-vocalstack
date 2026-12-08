'use strict';

const api = require('../lib/api');

const perform = async (z, bundle) => {
  const paging = Boolean(bundle.meta && bundle.meta.isFillingDynamicDropdown);
  const cursor = paging && bundle.meta.page ? (await z.cursor.get()) || undefined : undefined;
  if (paging && bundle.meta.page && !cursor) return [];
  const out = [];
  const seen = new Set();
  let next = cursor;
  for (let i = 0; i < 5; i += 1) {
    const r = await api.get(z, '/v1/transcriptions', { lifecycle: 'active', limit: 100, cursor: next });
    for (const t of (r && r.transcriptions) || []) {
      const ext = t.metadata && t.metadata.externalId;
      const value = ext === undefined || ext === null ? '' : String(ext).trim();
      if (!value || seen.has(value)) continue;
      seen.add(value);
      out.push({ id: value, name: t.name ? `${value} (${t.name})` : value });
    }
    next = r && r.nextCursor;
    if (!next || out.length >= 50) break;
  }
  if (paging) await z.cursor.set(next || '');
  return out;
};

module.exports = {
  key: 'external_id_list',
  noun: 'External ID',
  display: { label: 'External IDs', description: 'Triggers when the External IDs set on transcriptions in your VocalStack workspace are loaded.', hidden: true },
  operation: {
    type: 'polling',
    canPaginate: true,
    perform,
    sample: { id: 'crm-48213', name: 'crm-48213 (Team meeting)' },
    outputFields: [
      { key: 'id', label: 'External ID', type: 'string' },
      { key: 'name', label: 'External ID and Name', type: 'string' },
    ],
  },
};
