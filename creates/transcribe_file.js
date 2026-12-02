'use strict';

const path = require('path');
const FormData = require('form-data');

const api = require('../lib/api');
const { commonFields, createExtraFields, createOptions, tagCreated } = require('../lib/options');
const { shape, SAMPLE, OUTPUT_FIELDS } = require('../lib/transcription');
const { withJob } = require('./transcribe_link');

const fileNameOf = (response, fileUrl) => {
  const cd = response.headers.get('content-disposition') || '';
  const star = /filename\*=UTF-8''([^;]+)/i.exec(cd);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim());
    } catch (e) {}
  }
  const plain = /filename="?([^";]+)"?/i.exec(cd);
  if (plain) return plain[1].trim();
  try {
    const base = decodeURIComponent(path.posix.basename(new URL(fileUrl).pathname));
    if (base && base.includes('.')) return base;
  } catch (e) {}
  return 'recording';
};

const perform = async (z, bundle) => {
  const fileUrl = bundle.inputData.file;
  if (!fileUrl) throw new z.errors.Error('A file is required.', 'invalid_input', 400);
  const options = await createOptions(z, bundle.inputData);
  const download = await z.request({ url: fileUrl, method: 'GET', raw: true, skipThrowForStatus: true });
  if (download.status >= 400) {
    throw new z.errors.Error(`Could not download the file (HTTP ${download.status}).`, 'file_download_failed', download.status);
  }
  const given = bundle.inputData.fileName && String(bundle.inputData.fileName).trim();
  const filename = [...(given || fileNameOf(download, fileUrl))].slice(0, 255).join('');
  const type = (download.headers.get('content-type') || 'application/octet-stream').split(';')[0].trim();
  const length = Number(download.headers.get('content-length'));
  const form = new FormData();
  form.append('options', JSON.stringify(options));
  if (Number.isFinite(length) && length > 0) {
    form.append('file', download.body, { filename, contentType: type, knownLength: length });
  } else {
    const buffer = await download.buffer();
    if (!buffer.length) throw new z.errors.Error('The file is empty.', 'invalid_audio', 400);
    form.append('file', buffer, { filename, contentType: type });
  }
  const response = await z.request({
    url: api.url('/v1/transcriptions'),
    method: 'POST',
    body: form,
    headers: form.getHeaders(),
  });
  return shape(await withJob(z, await tagCreated(z, response.data, bundle.inputData)));
};

module.exports = {
  key: 'transcribe_file',
  noun: 'Transcription',
  display: {
    label: 'Transcribe a File',
    description: 'Uploads an audio or video file to VocalStack and starts its transcription.',
  },
  operation: {
    inputFields: [
      {
        key: 'file',
        label: 'File',
        type: 'file',
        required: true,
        helpText: 'The audio or video file (MP3, M4A, WAV, MP4, MOV…), usually mapped from an earlier step. For a very large file, use Transcribe a Link with a link to the file instead.',
      },
      {
        key: 'fileName',
        label: 'File Name',
        required: false,
        helpText: 'The file name with its extension, such as `interview.mp3`. Leave empty to use the name the file already has.',
      },
      ...commonFields,
      ...createExtraFields,
    ],
    perform,
    sample: { ...SAMPLE, kind: 'file', sourceUrl: null, sourceName: 'interview.mp3', status: 'processing', state: 'processing', jobState: 'queued', jobProgressPct: 0, title: null, summary: null, finalizedAt: null },
    outputFields: OUTPUT_FIELDS,
  },
  fileNameOf,
};
