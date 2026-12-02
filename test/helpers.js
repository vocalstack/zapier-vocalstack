'use strict';

const nock = require('nock');
const zapier = require('zapier-platform-core');
const App = require('../index');

const appTester = zapier.createAppTester(App);
const API = 'https://api.vocalstack.com';
const KEY = 'vs_test_key_123';
const authData = { apiKey: KEY };

const transcription = (over = {}) => ({
  id: '0193f5a2-7c41-7b9e-9d1a-3f2c6e8b4a10',
  code: 'k7m2qd',
  name: 'Weekly team meeting',
  kind: 'transcription',
  source: { kind: 'mic' },
  lifecycle: 'active',
  ownerPrincipalId: '0193f5a2-0000-7000-8000-000000000001',
  shareUrl: 'https://vocalstack.com/k7m2qd',
  settings: { speakerLabels: 'auto', summary: true },
  origin: 'api',
  createdAt: '2026-11-18T09:30:12Z',
  updatedAt: '2026-11-18T09:41:55Z',
  state: 'finalized',
  live: false,
  spokenLanguage: 'en',
  durationS: 1834.2,
  summary: 'The team agreed on a launch date.',
  title: 'Planning the launch',
  tags: [{ id: 't1', name: 'meetings', color: 'blue' }],
  job: {
    transcriptionId: '0193f5a2-7c41-7b9e-9d1a-3f2c6e8b4a10',
    state: 'done',
    progress: { pct: 100, processedS: 1834.2, segmentsDone: 40 },
    attempts: 1,
    createdAt: '2026-11-18T09:30:12Z',
    hasAudio: true,
    source: { kind: 'url', name: 'meeting.mp4', url: 'https://example.com/meeting.mp4' },
  },
  ...over,
});

const api = () =>
  nock(API, {
    reqheaders: {
      authorization: `Bearer ${KEY}`,
      'x-vocalstack-client': /^zapier\//,
    },
  });

beforeAll(() => {
  if (!nock.isActive()) nock.activate();
  nock.disableNetConnect();
});

afterEach(() => {
  const pending = nock.pendingMocks();
  nock.cleanAll();
  if (pending.length) throw new Error(`Unused mocks: ${pending.join(', ')}`);
});

afterAll(() => {
  nock.enableNetConnect();
  nock.restore();
});

module.exports = { App, appTester, API, KEY, authData, transcription, api, nock };
