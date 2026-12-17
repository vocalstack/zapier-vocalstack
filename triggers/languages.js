'use strict';

const api = require('../lib/api');

const build = (key, which, label, description) => ({
  key,
  noun: 'Language',
  display: { label, description, hidden: true },
  operation: {
    type: 'polling',
    perform: async (z) => {
      const r = await api.get(z, '/v1/languages');
      return (r.languages || [])
        .filter((l) => l[which])
        .map((l) => ({ id: l.code, name: l.native && l.native !== l.name ? `${l.name} (${l.native})` : l.name }))
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    sample: { id: 'es', name: 'Spanish (Español)' },
    outputFields: [
      { key: 'id', label: 'Language Code', type: 'string' },
      { key: 'name', label: 'Language Name', type: 'string' },
    ],
  },
});

module.exports = {
  spoken: build('spoken_language', 'transcription', 'Spoken Languages', 'Triggers when the list of languages that can be transcribed is loaded.'),
  translation: build('translation_language', 'translation', 'Translation Languages', 'Triggers when the list of languages transcripts can be translated into is loaded.'),
};
