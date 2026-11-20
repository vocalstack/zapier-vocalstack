'use strict';

const api = require('../lib/api');
const { bool } = require('../lib/options');
const { shape, fetchOne, exportText, SAMPLE, OUTPUT_FIELDS } = require('../lib/transcription');

const findId = async (z, query) => {
  const byName = await api.get(z, '/v1/transcriptions', { lifecycle: 'active', q: query.slice(0, 200), limit: 1 });
  const first = (byName.transcriptions || [])[0];
  if (first) return first.id;
  const bySpeech = await api.get(z, '/v1/search', { q: query, limit: 1 });
  const hit = (bySpeech.hits || [])[0];
  return hit ? hit.transcriptionId : undefined;
};

const perform = async (z, bundle) => {
  const givenId = bundle.inputData.transcriptionId && String(bundle.inputData.transcriptionId).trim();
  const query = bundle.inputData.query && String(bundle.inputData.query).trim();
  if (!givenId && !query) throw new z.errors.Error('Give a Transcription ID or words to search for.', 'invalid_input', 400);
  let t;
  if (givenId) {
    try {
      t = await fetchOne(z, givenId);
    } catch (e) {
      if (api.statusOfError(e) === 404) return [];
      throw e;
    }
  } else {
    const id = await findId(z, query);
    if (!id) return [];
    t = await fetchOne(z, id);
  }
  const out = shape(t);
  out.text = bool(bundle.inputData.includeText === undefined ? true : bundle.inputData.includeText)
    ? await exportText(z, t.id, { lang: bundle.inputData.language || undefined })
    : null;
  return [out];
};

module.exports = {
  key: 'find_transcription',
  noun: 'Transcription',
  display: {
    label: 'Find Transcription',
    description: 'Finds a transcription by its ID, or by words in its name, its source or what was said, and returns its text and summary.',
  },
  operation: {
    inputFields: [
      {
        key: 'transcriptionId',
        label: 'Transcription ID',
        required: false,
        helpText: 'The ID of the transcription, usually mapped from an earlier step. Leave empty to search with the words below.',
      },
      {
        key: 'query',
        label: 'Search Words',
        required: false,
        helpText: 'Words to look for: first in names, sources and links, then in what was said. The newest match is returned.',
      },
      {
        key: 'includeText',
        label: 'Include Transcript Text',
        type: 'boolean',
        required: false,
        default: 'true',
        helpText: 'Yes returns the full transcript text.',
      },
      {
        key: 'language',
        label: 'Text Language',
        required: false,
        dynamic: 'translation_language.id.name',
        helpText: 'Return the text translated into this language. Leave empty for the spoken language.',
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
