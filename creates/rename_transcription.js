'use strict';

const api = require('../lib/api');
const { shape, SAMPLE, OUTPUT_FIELDS, transcriptionIdField } = require('../lib/transcription');

const perform = async (z, bundle) => {
  const name = String(bundle.inputData.name || '').trim();
  if (!name) throw new z.errors.Error('A new name is required.', 'invalid_input', 400);
  const t = await api.send(z, 'PATCH', `/v1/transcriptions/${api.segment(bundle.inputData.transcriptionId)}`, { name });
  return shape(t);
};

module.exports = {
  key: 'rename_transcription',
  noun: 'Transcription',
  display: {
    label: 'Rename a Transcription',
    description: 'Changes the name of a transcription.',
  },
  operation: {
    inputFields: [
      transcriptionIdField('The transcription to rename.'),
      { key: 'name', label: 'New Name', required: true, helpText: 'The name shown for the transcription in VocalStack.' },
    ],
    perform,
    sample: { ...SAMPLE, name: 'Team meeting, 18 November' },
    outputFields: OUTPUT_FIELDS,
  },
};
