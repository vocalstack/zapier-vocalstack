'use strict';

const api = require('./api');
const metadata = require('./metadata');

const OPEN_STATES = new Set(['idle', 'pending', 'live', 'paused', 'processing']);

const kindOf = (t) => {
  if (t.live) return 'live';
  const source = t.job && t.job.source;
  if (source && (source.url || source.site)) return 'link';
  return 'file';
};

const statusOf = (t) => {
  const job = t.job;
  if (job) {
    if (job.state === 'done') return 'finished';
    if (job.state === 'failed') return 'failed';
    if (job.state === 'stopped') return 'stopped';
    return 'processing';
  }
  if (t.state === 'finalized') return 'finished';
  if (t.state === 'ended') return 'finished';
  if (OPEN_STATES.has(t.state)) return t.state === 'idle' ? 'not_started' : 'processing';
  return t.state || 'processing';
};

const isFinished = (t) => statusOf(t) === 'finished';

const shape = (t) => {
  const job = t.job || {};
  const source = job.source || {};
  const progress = job.progress || {};
  return {
    id: t.id,
    name: t.name,
    title: t.title || null,
    status: statusOf(t),
    state: t.state,
    kind: kindOf(t),
    live: Boolean(t.live),
    spokenLanguage: t.spokenLanguage || null,
    durationS: typeof t.durationS === 'number' ? t.durationS : typeof source.durationS === 'number' ? source.durationS : null,
    speakerCount: typeof t.speakerCount === 'number' ? t.speakerCount : null,
    summary: t.summary || null,
    summaryLanguage: t.summaryLanguage || null,
    shareUrl: t.shareUrl || null,
    code: t.code || null,
    origin: t.origin || null,
    lifecycle: t.lifecycle || null,
    tags: Array.isArray(t.tags) ? t.tags.map((x) => x.name).join(', ') : '',
    tagList: Array.isArray(t.tags) ? t.tags.map((x) => x.name) : [],
    metadata: t.metadata && typeof t.metadata === 'object' ? t.metadata : {},
    createdAt: t.createdAt || null,
    updatedAt: t.updatedAt || null,
    finalizedAt: t.finalizedAt || null,
    archivedAt: t.archivedAt || null,
    jobState: job.state || null,
    jobProgressPct: typeof progress.pct === 'number' ? progress.pct : null,
    jobError: job.error || null,
    sourceName: source.name || null,
    sourceUrl: source.url || null,
    sourceSite: source.site || null,
  };
};

const fetchOne = (z, id) => api.get(z, `/v1/transcriptions/${api.segment(id)}`);

const exportText = async (z, id, params) => {
  const response = await z.request({
    url: api.url(`/v1/transcriptions/${api.segment(id)}/export`),
    method: 'GET',
    params: api.clean({ format: 'txt', timestamps: 'off', ...params }),
    headers: { Accept: 'text/plain, application/json' },
  });
  return typeof response.content === 'string' ? response.content : '';
};

const requireFinished = (t) => {
  const status = statusOf(t);
  if (status === 'finished') return;
  if (status === 'failed') throw new Error(`The transcription "${t.name}" failed${t.job && t.job.error ? `: ${t.job.error}` : ''}.`);
  throw new Error(
    `The transcription "${t.name}" is not finished yet (${status}${t.job && t.job.progress ? `, ${t.job.progress.pct}%` : ''}). Start this Zap from the New Finished Transcription trigger, or add a Delay step before this one.`,
  );
};

const SAMPLE = {
  id: '0193f5a2-7c41-7b9e-9d1a-3f2c6e8b4a10',
  name: 'Weekly team meeting',
  title: 'Planning the spring product launch',
  status: 'finished',
  state: 'finalized',
  kind: 'link',
  live: false,
  spokenLanguage: 'en',
  durationS: 1834.2,
  speakerCount: 3,
  summary: 'The team agreed on a launch date of 14 March and split the remaining work between design, engineering and marketing.',
  summaryLanguage: 'en',
  shareUrl: 'https://vocalstack.com/k7m2qd',
  code: 'k7m2qd',
  origin: 'api',
  lifecycle: 'active',
  tags: 'meetings',
  tagList: ['meetings'],
  metadata: metadata.SAMPLE,
  createdAt: '2026-11-18T09:30:12Z',
  updatedAt: '2026-11-18T09:41:55Z',
  finalizedAt: '2026-11-18T09:41:55Z',
  archivedAt: null,
  jobState: 'done',
  jobProgressPct: 100,
  jobError: null,
  sourceName: 'Weekly team meeting.mp4',
  sourceUrl: 'https://example.com/recordings/weekly-team-meeting.mp4',
  sourceSite: null,
};

const OUTPUT_FIELDS = [
  { key: 'id', label: 'Transcription ID', type: 'string', primary: true },
  { key: 'name', label: 'Name', type: 'string' },
  { key: 'title', label: 'AI Title', type: 'string' },
  { key: 'status', label: 'Status', type: 'string' },
  { key: 'state', label: 'State', type: 'string' },
  { key: 'kind', label: 'Kind', type: 'string' },
  { key: 'live', label: 'Live', type: 'boolean' },
  { key: 'spokenLanguage', label: 'Spoken Language', type: 'string' },
  { key: 'durationS', label: 'Duration (Seconds)', type: 'number' },
  { key: 'speakerCount', label: 'Speaker Count', type: 'integer' },
  { key: 'summary', label: 'Summary', type: 'string' },
  { key: 'summaryLanguage', label: 'Summary Language', type: 'string' },
  { key: 'shareUrl', label: 'Link', type: 'string' },
  { key: 'code', label: 'Code', type: 'string' },
  { key: 'origin', label: 'Origin', type: 'string' },
  { key: 'lifecycle', label: 'Lifecycle', type: 'string' },
  { key: 'tags', label: 'Tags', type: 'string' },
  { key: 'tagList[]', label: 'Tag List', type: 'string' },
  ...metadata.OUTPUT_FIELDS,
  { key: 'createdAt', label: 'Created At', type: 'datetime' },
  { key: 'updatedAt', label: 'Updated At', type: 'datetime' },
  { key: 'finalizedAt', label: 'Finished At', type: 'datetime' },
  { key: 'archivedAt', label: 'Deleted At', type: 'datetime' },
  { key: 'jobState', label: 'Job State', type: 'string' },
  { key: 'jobProgressPct', label: 'Job Progress (%)', type: 'integer' },
  { key: 'jobError', label: 'Job Error', type: 'string' },
  { key: 'sourceName', label: 'Source Name', type: 'string' },
  { key: 'sourceUrl', label: 'Source URL', type: 'string' },
  { key: 'sourceSite', label: 'Source Site', type: 'string' },
];

const transcriptionIdField = (helpText) => ({
  key: 'transcriptionId',
  label: 'Transcription',
  required: true,
  dynamic: 'new_transcription.id.name',
  helpText: helpText || 'Choose a transcription, or map a Transcription ID from an earlier step.',
});

module.exports = { shape, statusOf, isFinished, kindOf, fetchOne, exportText, requireFinished, SAMPLE, OUTPUT_FIELDS, transcriptionIdField };
