'use strict';

const api = require('../lib/api');
const { commonFields, createExtraFields, createOptions, tagCreated } = require('../lib/options');
const { shape, SAMPLE, OUTPUT_FIELDS } = require('../lib/transcription');

const withJob = async (z, t) => {
  if (!t.job && !t.live) {
    try {
      t.job = await api.get(z, `/v1/transcriptions/${api.segment(t.id)}/job`);
    } catch (e) {
      t.job = null;
    }
  }
  return t;
};

const perform = async (z, bundle) => {
  const url = String(bundle.inputData.url || '').trim();
  if (!url) throw new z.errors.Error('A link is required.', 'invalid_input', 400);
  if (url.length > 2048) throw new z.errors.Error('The link is longer than 2048 characters.', 'invalid_input', 400);
  const t = await api.send(z, 'POST', '/v1/transcriptions', { ...(await createOptions(z, bundle.inputData)), url });
  return shape(await withJob(z, await tagCreated(z, t, bundle.inputData)));
};

module.exports = {
  key: 'transcribe_link',
  noun: 'Transcription',
  display: {
    label: 'Transcribe a Link',
    description: 'Starts a transcription of a public link to audio or video, such as a YouTube video, a podcast episode or a file URL.',
  },
  operation: {
    inputFields: [
      {
        key: 'url',
        label: 'Link',
        required: true,
        helpText: 'A public link to the recording: a file URL (MP3, MP4, WAV…), a YouTube, Vimeo or Loom page, a podcast episode and more.',
      },
      ...commonFields,
      ...createExtraFields,
    ],
    perform,
    sample: { ...SAMPLE, status: 'processing', state: 'processing', jobState: 'queued', jobProgressPct: 0, title: null, summary: null, finalizedAt: null },
    outputFields: OUTPUT_FIELDS,
  },
  withJob,
};
