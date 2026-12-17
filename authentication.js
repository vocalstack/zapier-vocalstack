'use strict';

const api = require('./lib/api');

const test = (z) => api.get(z, '/v1/me');

const connectionLabel = (z, bundle) => {
  const me = bundle.inputData || {};
  const ws = me.workspace;
  const team = ws && ws.name && !ws.personal ? ws.name : '';
  const person = me.displayName || '';
  if (person && team) return `${person} (${team})`;
  if (person || team) return person || team;
  const id = me.principalId || (ws && ws.id) || '';
  return id ? `Account ${String(id).slice(0, 8)}` : 'API key';
};

module.exports = {
  type: 'custom',
  fields: [
    {
      key: 'apiKey',
      label: 'API Key',
      type: 'password',
      required: true,
      helpText:
        'Create an API key in the [VocalStack Dashboard](https://vocalstack.com) under **API keys**, then paste it here. Transcriptions made through Zapier are billed to the workspace the key belongs to.',
    },
  ],
  test,
  connectionLabel,
};
