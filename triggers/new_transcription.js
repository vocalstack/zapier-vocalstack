'use strict';

const api = require('../lib/api');
const { shape, SAMPLE, OUTPUT_FIELDS } = require('../lib/transcription');

const listPage = async (z, bundle, limit) => {
  const paging = Boolean(bundle.meta && bundle.meta.isFillingDynamicDropdown);
  const cursor = paging && bundle.meta.page ? (await z.cursor.get()) || undefined : undefined;
  if (paging && bundle.meta.page && !cursor) return [];
  const page = await api.get(z, '/v1/transcriptions', { lifecycle: 'active', limit, cursor });
  if (paging) await z.cursor.set(page.nextCursor || '');
  return page.transcriptions || [];
};

const perform = async (z, bundle) => {
  const items = await listPage(z, bundle, 100);
  return items.map(shape);
};

module.exports = {
  key: 'new_transcription',
  noun: 'Transcription',
  display: {
    label: 'New Transcription',
    description: 'Triggers when a new transcription is created in your VocalStack workspace, whether it is finished or not.',
  },
  operation: {
    type: 'polling',
    canPaginate: true,
    perform,
    sample: SAMPLE,
    outputFields: OUTPUT_FIELDS,
  },
  listPage,
};
