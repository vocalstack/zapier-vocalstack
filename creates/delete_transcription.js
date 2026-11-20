'use strict';

const api = require('../lib/api');
const { transcriptionIdField } = require('../lib/transcription');

const perform = async (z, bundle) => {
  const id = api.segment(bundle.inputData.transcriptionId);
  const t = await api.send(z, 'POST', `/v1/transcriptions/${id}/archive`);
  return {
    id: t.id,
    name: t.name,
    deleted: true,
    deletedAt: t.archivedAt || null,
    restorableUntil: t.purgeAfter || null,
  };
};

module.exports = {
  key: 'delete_transcription',
  noun: 'Transcription',
  display: {
    label: 'Delete a Transcription',
    description: 'Moves a transcription to the trash, where it can be restored for 30 days before it is removed for good.',
  },
  operation: {
    inputFields: [
      transcriptionIdField('The transcription to delete. A live transcription must be stopped first, and a locked one cannot be deleted.'),
    ],
    perform,
    sample: {
      id: '0193f5a2-7c41-7b9e-9d1a-3f2c6e8b4a10',
      name: 'Weekly team meeting',
      deleted: true,
      deletedAt: '2026-11-19T10:02:00Z',
      restorableUntil: '2026-12-19T10:02:00Z',
    },
    outputFields: [
      { key: 'id', label: 'Transcription ID', type: 'string' },
      { key: 'name', label: 'Name', type: 'string' },
      { key: 'deleted', label: 'Deleted', type: 'boolean' },
      { key: 'deletedAt', label: 'Deleted At', type: 'datetime' },
      { key: 'restorableUntil', label: 'Restorable Until', type: 'datetime' },
    ],
  },
};
