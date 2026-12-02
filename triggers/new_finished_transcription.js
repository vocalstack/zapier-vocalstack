'use strict';

const api = require('../lib/api');
const hydrators = require('../hydrators');
const { shape, isFinished, SAMPLE, OUTPUT_FIELDS } = require('../lib/transcription');

const perform = async (z, bundle) => {
  const tag = bundle.inputData && bundle.inputData.tag ? String(bundle.inputData.tag).trim() : undefined;
  const page = await api.get(z, '/v1/transcriptions', { lifecycle: 'active', limit: 100, tag });
  return (page.transcriptions || []).filter(isFinished).map((t) => ({
    ...shape(t),
    text: z.dehydrate(hydrators.transcriptText, { id: t.id }),
  }));
};

module.exports = {
  key: 'new_finished_transcription',
  noun: 'Transcription',
  display: {
    label: 'New Finished Transcription',
    description: 'Triggers when a transcription finishes and its transcript, title and summary are ready.',
  },
  operation: {
    type: 'polling',
    inputFields: [
      {
        key: 'tag',
        label: 'Only With Tag',
        required: false,
        dynamic: 'tag_list.name.name',
        helpText: 'Trigger only for transcriptions with this tag. Leave empty for all.',
      },
    ],
    perform,
    sample: {
      ...SAMPLE,
      text: 'Thanks everyone for joining. Let us start with the launch date.\nWe agreed on the fourteenth of March.',
    },
    outputFields: [...OUTPUT_FIELDS, { key: 'text', label: 'Transcript Text', type: 'string' }],
  },
};
