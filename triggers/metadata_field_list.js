'use strict';

const { listFields } = require('../lib/metadata');

module.exports = {
  key: 'metadata_field_list',
  noun: 'Metadata Field',
  display: { label: 'Metadata Fields', description: 'Triggers when the list of metadata fields in your VocalStack workspace is loaded.', hidden: true },
  operation: {
    type: 'polling',
    perform: async (z) =>
      (await listFields(z))
        .slice()
        .sort((a, b) => (a.position || 0) - (b.position || 0))
        .map((f) => ({ id: f.id, key: f.key, label: f.label, type: f.type, system: Boolean(f.system), public: Boolean(f.public), options: (f.options || []).join(', '), position: f.position })),
    sample: { id: 'location', key: 'location', label: 'Location', type: 'text', system: true, public: false, options: '', position: 1 },
    outputFields: [
      { key: 'id', label: 'Field ID', type: 'string' },
      { key: 'key', label: 'Key', type: 'string' },
      { key: 'label', label: 'Label', type: 'string' },
      { key: 'type', label: 'Type', type: 'string' },
      { key: 'system', label: 'System Field', type: 'boolean' },
      { key: 'public', label: 'Shown to Listeners', type: 'boolean' },
      { key: 'options', label: 'Choices', type: 'string' },
      { key: 'position', label: 'Position', type: 'integer' },
    ],
  },
};
