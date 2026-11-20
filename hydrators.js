'use strict';

const api = require('./lib/api');
const { exportText } = require('./lib/transcription');

const transcriptText = (z, bundle) => exportText(z, bundle.inputData.id, { lang: bundle.inputData.lang });

const exportFile = async (z, bundle) => {
  const { id, format, lang, timestamps, speakerLabels, summary } = bundle.inputData;
  const response = await z.request({
    url: api.url(`/v1/transcriptions/${api.segment(id)}/export`),
    method: 'GET',
    params: api.clean({ format, lang, timestamps, speakerLabels, summary }),
    raw: true,
    skipThrowForStatus: true,
  });
  if (response.status >= 400) {
    const text = await response.text();
    throw api.errorFor(z, response.status, api.parseBody({ content: text }), response.headers.get('retry-after'));
  }
  return z.stashFile(response, undefined, bundle.inputData.fileName || undefined);
};

module.exports = { transcriptText, exportFile };
