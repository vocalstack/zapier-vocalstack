'use strict';

const api = require('../lib/api');
const { metadataInputFields, metadataFrom, tagsField } = require('../lib/metadata');
const { applyTags } = require('../lib/tags');
const { shape, fetchOne, SAMPLE, OUTPUT_FIELDS, transcriptionIdField } = require('../lib/transcription');

const perform = async (z, bundle) => {
  const input = bundle.inputData;
  const id = api.segment(input.transcriptionId);
  const body = {};
  const name = input.name === undefined || input.name === null ? '' : String(input.name).trim();
  if (name) body.name = name;
  const metadata = await metadataFrom(z, input);
  if (metadata) body.metadata = metadata;
  const hasTags = (input.addTags && input.addTags.length) || (input.removeTags && input.removeTags.length);
  let t;
  if (Object.keys(body).length) t = await api.send(z, 'PATCH', `/v1/transcriptions/${id}`, body);
  else if (hasTags) t = await fetchOne(z, input.transcriptionId);
  else throw new z.errors.Error('Give a new name, metadata or tags to change.', 'invalid_input', 400);
  return shape(await applyTags(z, t, input.addTags, input.removeTags));
};

module.exports = {
  key: 'update_transcription',
  noun: 'Transcription',
  display: {
    label: 'Update a Transcription',
    description: 'Changes the name, metadata or tags of a transcription. Fields left empty stay as they are.',
  },
  operation: {
    inputFields: [
      transcriptionIdField('The transcription to update.'),
      { key: 'name', label: 'New Name', required: false, helpText: 'The name shown for the transcription in VocalStack. Leave empty to keep it.' },
      tagsField('addTags', 'Add Tags', 'Tags to put on the transcription, by name. A tag the workspace does not have yet is created.'),
      tagsField('removeTags', 'Remove Tags', 'Tags to take off the transcription, by name.'),
      ...metadataInputFields({ clear: true }),
    ],
    perform,
    sample: SAMPLE,
    outputFields: OUTPUT_FIELDS,
  },
};
