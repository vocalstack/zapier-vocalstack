'use strict';

const api = require('./lib/api');

const test = (z) => api.get(z, '/v1/me');

const connectionLabel = (z, bundle) => {
  const me = bundle.inputData || {};
  const person = me.displayName || 'VocalStack';
  const ws = me.workspace;
  if (ws && ws.name && !ws.personal) return `${person} (${ws.name})`;
  return person;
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
