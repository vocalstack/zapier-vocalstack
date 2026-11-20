'use strict';

const { fetchOne, exportText, requireFinished, transcriptionIdField } = require('../lib/transcription');

const family = (l) => String(l || '').split(/[_-]/)[0].toLowerCase();

const perform = async (z, bundle) => {
  const { transcriptionId, timestamps } = bundle.inputData;
  const language = String(bundle.inputData.language || '').trim().toLowerCase();
  if (!language) throw new z.errors.Error('A target language is required.', 'invalid_input', 400);
  const t = await fetchOne(z, transcriptionId);
  requireFinished(t);
  const same = Boolean(t.spokenLanguage) && family(t.spokenLanguage) === family(language);
  const text = await exportText(z, t.id, {
    lang: same ? undefined : language,
    timestamps: ['off', 'paragraph', 'line'].includes(timestamps) ? timestamps : 'off',
  });
  return {
    id: t.id,
    name: t.name,
    language,
    spokenLanguage: t.spokenLanguage || null,
    translated: !same,
    text,
  };
};

module.exports = {
  key: 'translate_transcription',
  noun: 'Translation',
  display: {
    label: 'Translate a Transcription',
    description: 'Translates a finished transcription into another language and returns the translated text.',
  },
  operation: {
    inputFields: [
      transcriptionIdField('The finished transcription to translate.'),
      {
        key: 'language',
        label: 'Target Language',
        required: true,
        dynamic: 'translation_language.id.name',
        helpText: 'The language to translate into. When it is the spoken language, the original text is returned.',
      },
      {
        key: 'timestamps',
        label: 'Timestamps',
        required: false,
        default: 'off',
        choices: [
          { value: 'off', sample: 'off', label: 'None' },
          { value: 'paragraph', sample: 'paragraph', label: 'One per paragraph' },
          { value: 'line', sample: 'line', label: 'One per line' },
        ],
        helpText: 'Whether the text carries times from the recording.',
      },
    ],
    perform,
    sample: {
      id: '0193f5a2-7c41-7b9e-9d1a-3f2c6e8b4a10',
      name: 'Weekly team meeting',
      language: 'es',
      spokenLanguage: 'en',
      translated: true,
      text: 'Gracias a todos por venir. Empecemos con la fecha de lanzamiento.\nAcordamos el catorce de marzo.',
    },
    outputFields: [
      { key: 'id', label: 'Transcription ID', type: 'string' },
      { key: 'name', label: 'Name', type: 'string' },
      { key: 'language', label: 'Language', type: 'string' },
      { key: 'spokenLanguage', label: 'Spoken Language', type: 'string' },
      { key: 'translated', label: 'Translated', type: 'boolean' },
      { key: 'text', label: 'Translated Text', type: 'string' },
    ],
  },
};
