'use strict';

const api = require('../lib/api');
const hydrators = require('../hydrators');
const { bool } = require('../lib/options');
const { fetchOne, statusOf, transcriptionIdField } = require('../lib/transcription');

const TEXT_FORMATS = new Set(['txt', 'srt', 'vtt', 'md', 'json']);
const FORMATS = ['txt', 'srt', 'vtt', 'md', 'json', 'pdf', 'xlsx'];

const fileNameFrom = (disposition, fallback) => {
  const cd = disposition || '';
  const star = /filename\*=UTF-8''([^;]+)/i.exec(cd);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim());
    } catch (e) {}
  }
  const plain = /filename="([^"]*)"/i.exec(cd);
  return plain && plain[1] ? plain[1] : fallback;
};

const safeName = (s) => String(s || 'transcript').replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'transcript';

const perform = async (z, bundle) => {
  const input = bundle.inputData;
  const format = String(input.format || 'txt').toLowerCase();
  if (!FORMATS.includes(format)) throw new z.errors.Error(`Format must be one of ${FORMATS.join(', ')}.`, 'invalid_input', 400);
  const t = await fetchOne(z, input.transcriptionId);
  const lang = input.language ? String(input.language).trim().toLowerCase() : undefined;
  const params = api.clean({
    format,
    lang,
    timestamps: ['off', 'paragraph', 'line'].includes(input.timestamps) ? input.timestamps : undefined,
    speakerLabels: ['auto', 'on', 'off'].includes(input.speakerLabels) ? input.speakerLabels : undefined,
    summary: bool(input.includeSummary) ? 'true' : undefined,
  });
  let fileName = `${safeName(t.name)}${lang ? `.${lang}` : ''}.${format}`;
  let content = null;
  if (TEXT_FORMATS.has(format)) {
    const response = await z.request({
      url: api.url(`/v1/transcriptions/${api.segment(t.id)}/export`),
      method: 'GET',
      params,
      headers: { Accept: '*/*' },
    });
    content = typeof response.content === 'string' ? response.content : '';
    fileName = fileNameFrom(response.headers.get('content-disposition'), fileName);
  }
  return {
    id: t.id,
    name: t.name,
    format,
    language: lang || t.spokenLanguage || null,
    status: statusOf(t),
    partial: statusOf(t) !== 'finished',
    fileName,
    content,
    file: z.dehydrateFile(hydrators.exportFile, { id: t.id, ...params, fileName }),
  };
};

module.exports = {
  key: 'export_transcription',
  noun: 'Export',
  display: {
    label: 'Export a Transcription',
    description: 'Exports a transcription as subtitles (SRT, WebVTT), text, Markdown, JSON, PDF or a spreadsheet (XLSX), optionally translated.',
  },
  operation: {
    inputFields: [
      transcriptionIdField('The transcription to export. An unfinished one exports what is transcribed so far.'),
      {
        key: 'format',
        label: 'Format',
        required: true,
        default: 'srt',
        choices: [
          { value: 'srt', sample: 'srt', label: 'SRT subtitles' },
          { value: 'vtt', sample: 'vtt', label: 'WebVTT subtitles' },
          { value: 'txt', sample: 'txt', label: 'Plain text' },
          { value: 'md', sample: 'md', label: 'Markdown' },
          { value: 'json', sample: 'json', label: 'JSON' },
          { value: 'pdf', sample: 'pdf', label: 'PDF (file only)' },
          { value: 'xlsx', sample: 'xlsx', label: 'XLSX spreadsheet (file only)' },
        ],
        helpText: 'The file format. Text formats also return their content as text; PDF and XLSX return only the file.',
      },
      {
        key: 'language',
        label: 'Language',
        required: false,
        dynamic: 'translation_language.id.name',
        helpText: 'Translate the export into this language. Leave empty to export in the spoken language.',
      },
      {
        key: 'timestamps',
        label: 'Timestamps',
        required: false,
        choices: [
          { value: 'paragraph', sample: 'paragraph', label: 'One per paragraph' },
          { value: 'line', sample: 'line', label: 'One per line' },
          { value: 'off', sample: 'off', label: 'None' },
        ],
        helpText: 'For text, Markdown and PDF: how often times from the recording appear. Defaults to one per paragraph.',
      },
      {
        key: 'speakerLabels',
        label: 'Speaker Labels',
        required: false,
        choices: [
          { value: 'auto', sample: 'auto', label: 'When needed' },
          { value: 'on', sample: 'on', label: 'On' },
          { value: 'off', sample: 'off', label: 'Off' },
        ],
        helpText: "Overrides the transcription's own speaker-label setting for this file only.",
      },
      {
        key: 'includeSummary',
        label: 'Include Summary',
        type: 'boolean',
        required: false,
        default: 'false',
        helpText: 'Yes puts the AI summary first (text, Markdown, PDF, JSON and XLSX) when the transcription has one.',
      },
    ],
    perform,
    sample: {
      id: '0193f5a2-7c41-7b9e-9d1a-3f2c6e8b4a10',
      name: 'Weekly team meeting',
      format: 'srt',
      language: 'en',
      status: 'finished',
      partial: false,
      fileName: 'Weekly team meeting.srt',
      content: '1\n00:00:00,000 --> 00:00:03,200\nThanks everyone for joining.\n',
      file: 'https://zapier-dev-files.s3.amazonaws.com/cli-platform/weekly-team-meeting.srt',
    },
    outputFields: [
      { key: 'id', label: 'Transcription ID', type: 'string' },
      { key: 'name', label: 'Name', type: 'string' },
      { key: 'format', label: 'Format', type: 'string' },
      { key: 'language', label: 'Language', type: 'string' },
      { key: 'status', label: 'Status', type: 'string' },
      { key: 'partial', label: 'Partial', type: 'boolean' },
      { key: 'fileName', label: 'File Name', type: 'string' },
      { key: 'content', label: 'Content', type: 'string' },
      { key: 'file', label: 'File', type: 'file' },
    ],
  },
  fileNameFrom,
};
