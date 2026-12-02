'use strict';

const { listTags } = require('../lib/tags');

module.exports = {
  key: 'tag_list',
  noun: 'Tag',
  display: { label: 'Tags', description: 'Triggers when the list of tags in your VocalStack workspace is loaded.', hidden: true },
  operation: {
    type: 'polling',
    perform: async (z) => (await listTags(z)).map((t) => ({ id: t.id, name: t.name, color: t.color })).sort((a, b) => a.name.localeCompare(b.name)),
    sample: { id: '0193f5a2-1111-7000-8000-000000000001', name: 'meetings', color: 'blue' },
    outputFields: [
      { key: 'id', label: 'Tag ID', type: 'string' },
      { key: 'name', label: 'Tag Name', type: 'string' },
      { key: 'color', label: 'Color', type: 'string' },
    ],
  },
};
