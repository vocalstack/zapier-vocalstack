'use strict';

const api = require('../lib/api');
const { bool } = require('../lib/options');
const { shape, fetchOne, exportText, SAMPLE, OUTPUT_FIELDS } = require('../lib/transcription');

const filtersOf = (z, input) => {
  const params = {};
  const tag = input.tag && String(input.tag).trim();
  if (tag) params.tag = tag;
  const meta = {};
  const dict = input.metadataFilter && typeof input.metadataFilter === 'object' ? input.metadataFilter : {};
  for (const [k, v] of Object.entries(dict)) {
    const key = String(k).trim();
    const value = v === undefined || v === null ? '' : String(v).trim();
    if (key && value) meta[key] = value;
  }
  const externalId = input.externalId && String(input.externalId).trim();
  if (externalId) meta.externalId = externalId;
  const keys = Object.keys(meta);
  if (keys.length > 10) throw new z.errors.Error('Filter by at most 10 metadata fields.', 'invalid_input', 400);
  for (const k of keys) params[`metadata[${k}]`] = meta[k];
  return params;
};

const findFiltered = async (z, query, filters) => {
  const page = await api.get(z, '/v1/transcriptions', { lifecycle: 'active', q: query ? query.slice(0, 200) : undefined, limit: 1, ...filters });
  const first = (page.transcriptions || [])[0];
  return first ? first.id : undefined;
};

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
  const filters = filtersOf(z, bundle.inputData);
  const filtered = Object.keys(filters).length > 0;
  if (!givenId && !query && !filtered) throw new z.errors.Error('Give a Transcription ID, words to search for, an External ID, a tag or metadata to match.', 'invalid_input', 400);
  let t;
  if (givenId) {
    try {
      t = await fetchOne(z, givenId);
    } catch (e) {
      if (api.statusOfError(e) === 404) return [];
      throw e;
    }
  } else {
    const id = filtered ? await findFiltered(z, query, filters) : await findId(z, query);
    if (!id) return [];
    t = await fetchOne(z, id);
  }
  const out = shape(t);
  const includeText = bundle.inputData.includeText;
  out.text = bool(includeText === undefined || includeText === null || includeText === '' ? true : includeText)
    ? await exportText(z, t.id, { lang: bundle.inputData.language || undefined })
    : null;
  return [out];
};

module.exports = {
  key: 'find_transcription',
  noun: 'Transcription',
  display: {
    label: 'Find Transcription',
    description: 'Finds a transcription by its ID, by words in its name, its source or what was said, or by its tags and metadata (such as its External ID), and returns its text and summary.',
  },
  operation: {
    inputFields: [
      {
        key: 'transcriptionId',
        label: 'Transcription',
        required: false,
        dynamic: 'new_transcription.id.name',
        helpText: 'Choose a transcription, or map a Transcription ID from an earlier step. Leave empty to search with the fields below.',
      },
      {
        key: 'query',
        label: 'Search Words',
        required: false,
        helpText: 'Words to look for: first in names, sources, links and metadata, then in what was said. The newest match is returned.',
      },
      {
        key: 'externalId',
        label: 'External ID',
        required: false,
        dynamic: 'external_id_list.id.name',
        helpText: "Find the transcription with this External ID (your own system's ID, set in its metadata).",
      },
      {
        key: 'tag',
        label: 'Tag',
        required: false,
        dynamic: 'tag_list.name.name',
        helpText: 'Only transcriptions with this tag.',
      },
      {
        key: 'metadataFilter',
        label: 'Metadata',
        dict: true,
        required: false,
        helpText: 'Only transcriptions whose metadata matches, by field key, such as `preacher` → `John Smith` or `recordedAt` → `2026-03`. Case does not matter; up to 10 fields, all must match. With a tag or metadata, what was said is not searched.',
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
