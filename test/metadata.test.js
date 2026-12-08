'use strict';

const { App, appTester, authData, api, transcription, nock } = require('./helpers');

const id = transcription().id;
const fields = {
  fields: [
    { id: 'recordedAt', key: 'recordedAt', label: 'Recorded at', type: 'datetime', options: [], public: false, system: true, position: 0 },
    { id: 'u1', key: 'series', label: 'Series', type: 'choice', options: ['Advent', 'Lent'], public: true, system: false, position: 9 },
    { id: 'u2', key: 'topics', label: 'Topics', type: 'multi_choice', options: ['Hope', 'Joy'], public: false, system: false, position: 10 },
    { id: 'u3', key: 'attendance', label: 'Attendance', type: 'number', options: [], public: false, system: false, position: 11 },
    { id: 'u4', key: 'live', label: 'Streamed', type: 'boolean', options: [], public: false, system: false, position: 12 },
    { id: 'u5', key: 'notes', label: 'Notes', type: 'long_text', options: [], public: false, system: false, position: 13 },
  ],
};
const queued = (over = {}) => transcription({ state: 'processing', job: { state: 'queued', progress: { pct: 0 }, source: { kind: 'url', name: 'x', url: 'https://example.com/a.mp3' } }, tags: [], ...over });

describe('Transcribe a Link with metadata and tags', () => {
  it('sends system and custom metadata typed by the workspace fields, then tags by name', async () => {
    api().get('/v1/metadata-fields').reply(200, fields);
    api()
      .post('/v1/transcriptions', {
        url: 'https://example.com/a.mp3',
        shareLink: false,
        settings: { speakerLabels: 'auto' },
        metadata: {
          recordedAt: '2026-03-14',
          externalId: 'post-42',
          episode: 12,
          custom: { series: 'Advent', topics: ['Hope', 'Joy'], attendance: 120, live: true, brandNew: 'yes please' },
        },
      })
      .reply(201, queued({ metadata: { externalId: 'post-42' } }));
    api().get('/v1/tags').reply(200, { tags: [{ id: 't1', name: 'Sermons', color: 'teal', createdAt: 'x' }] });
    api().post('/v1/tags', { name: 'advent 2026' }).reply(201, { id: 't9', name: 'advent 2026', color: 'blue', createdAt: 'x' });
    api().post('/v1/tags/t1/transcriptions', { add: [id] }).reply(200, { id: 't1', name: 'Sermons', color: 'teal', createdAt: 'x' });
    api().post('/v1/tags/t9/transcriptions', { add: [id] }).reply(200, { id: 't9', name: 'advent 2026', color: 'blue', createdAt: 'x' });
    const out = await appTester(App.creates.transcribe_link.operation.perform, {
      authData,
      inputData: {
        url: 'https://example.com/a.mp3',
        metadata_recordedAt: ' 2026-03-14 ',
        metadata_externalRef: 'post-42',
        metadata_episode: '12',
        metadata_location: '',
        metadataCustom__series: 'Advent',
        metadataCustom__topics: 'Hope, Joy',
        metadataCustom__attendance: '120',
        metadataCustom__live: 'true',
        metadataCustom: { brandNew: 'yes please', series: 'ignored, set above' },
        tags: ['sermons', 'advent 2026', 'Sermons'],
      },
    });
    expect(out).toMatchObject({ tags: 'Sermons, advent 2026', tagList: ['Sermons', 'advent 2026'], metadata: { externalId: 'post-42' } });
  });

  it('sends no metadata and no tag calls when none are given', async () => {
    api().post('/v1/transcriptions', { url: 'https://example.com/a.mp3', shareLink: false, settings: { speakerLabels: 'auto' } }).reply(201, queued());
    await appTester(App.creates.transcribe_link.operation.perform, { authData, inputData: { url: 'https://example.com/a.mp3', tags: [] } });
  });

  it('shows the API message when the External ID is taken', async () => {
    api().post('/v1/transcriptions').reply(409, { defined: true, code: 'conflict', status: 409, message: 'Another transcription already has this externalId.', data: {} });
    await expect(
      appTester(App.creates.transcribe_link.operation.perform, { authData, inputData: { url: 'https://example.com/a.mp3', metadata_externalRef: 'dup' } }),
    ).rejects.toThrow(/already has this externalId/);
  });

  it('refuses a number field that is not a number', async () => {
    await expect(
      appTester(App.creates.transcribe_link.operation.perform, { authData, inputData: { url: 'https://example.com/a.mp3', metadata_episode: 'twelve' } }),
    ).rejects.toThrow(/needs a number/);
  });

  it('builds typed input fields from the workspace fields', async () => {
    api().get('/v1/metadata-fields').reply(200, fields);
    const fn = App.creates.transcribe_link.operation.inputFields.find((f) => typeof f === 'function');
    const out = await appTester(fn, { authData, inputData: {} });
    expect(out.map((f) => f.key)).toEqual(['metadataCustom__series', 'metadataCustom__topics', 'metadataCustom__attendance', 'metadataCustom__live', 'metadataCustom__notes']);
    expect(out[0]).toMatchObject({ choices: ['Advent', 'Lent'], type: 'string' });
    expect(out[1]).toMatchObject({ list: true, choices: ['Hope', 'Joy'] });
    expect(out[2].type).toBe('number');
    expect(out[3].type).toBe('boolean');
    expect(out[4].type).toBe('text');
  });

  it('builds no custom input fields when the field list cannot be read', async () => {
    api().get('/v1/metadata-fields').reply(404, { defined: true, code: 'not_found', status: 404, message: 'Not found.', data: {} });
    const fn = App.creates.transcribe_link.operation.inputFields.find((f) => typeof f === 'function');
    expect(await appTester(fn, { authData, inputData: {} })).toEqual([]);
  });
});

describe('Transcribe a File with metadata and tags', () => {
  it('puts metadata in the options part and tags afterwards', async () => {
    nock('https://files.example.com').get('/x').reply(200, Buffer.from('RIFFwav'), { 'Content-Type': 'audio/wav', 'Content-Length': '7' });
    let body = '';
    api()
      .post('/v1/transcriptions', (b) => {
        body = String(b);
        return true;
      })
      .reply(201, transcription({ tags: [], job: { state: 'queued', progress: { pct: 0 }, source: { kind: 'file', name: 'call.wav' } } }));
    api().get('/v1/tags').reply(200, { tags: [{ id: 't1', name: 'calls', color: 'teal', createdAt: 'x' }] });
    api().post('/v1/tags/t1/transcriptions', { add: [id] }).reply(200, { id: 't1', name: 'calls', color: 'teal', createdAt: 'x' });
    const out = await appTester(App.creates.transcribe_file.operation.perform, {
      authData,
      inputData: { file: 'https://files.example.com/x', metadata_location: 'Berlin', tags: 'calls' },
    });
    expect(body).toContain('{"settings":{"speakerLabels":"auto"},"shareLink":false,"metadata":{"location":"Berlin"}}');
    expect(out.tags).toBe('calls');
  });
});

describe('Update a Transcription', () => {
  const perform = App.creates.update_transcription.operation.perform;

  it('patches name and metadata, clears fields, adds and removes tags', async () => {
    api().get('/v1/metadata-fields').reply(200, fields);
    api()
      .patch(`/v1/transcriptions/${id}`, { name: 'Advent 1', metadata: { location: 'Chapel', license: null, custom: { attendance: 80, notes: null } } })
      .reply(200, transcription({ name: 'Advent 1', tags: [{ id: 't1', name: 'meetings', color: 'blue' }], metadata: { location: 'Chapel', custom: { attendance: 80 } } }));
    api().get('/v1/tags').reply(200, { tags: [{ id: 't1', name: 'meetings', color: 'blue', createdAt: 'x' }, { id: 't2', name: 'Sermons', color: 'teal', createdAt: 'x' }] });
    api().post('/v1/tags/t2/transcriptions', { add: [id] }).reply(200, {});
    api().post('/v1/tags/t1/transcriptions', { remove: [id] }).reply(200, {});
    const out = await appTester(perform, {
      authData,
      inputData: { transcriptionId: id, name: ' Advent 1 ', metadata_location: 'Chapel', metadataCustom__attendance: 80, clearMetadata: ['license', 'notes', 'location'], addTags: ['sermons'], removeTags: ['MEETINGS', 'unknown tag'] },
    });
    expect(out).toMatchObject({ name: 'Advent 1', tags: 'Sermons', tagList: ['Sermons'], metadata: { location: 'Chapel', custom: { attendance: 80 } } });
  });

  it('only tags when nothing else changes', async () => {
    api().get(`/v1/transcriptions/${id}`).reply(200, transcription());
    api().get('/v1/tags').reply(200, { tags: [{ id: 't1', name: 'meetings', color: 'blue', createdAt: 'x' }] });
    api().post('/v1/tags/t1/transcriptions', { add: [id] }).reply(200, {});
    const out = await appTester(perform, { authData, inputData: { transcriptionId: id, addTags: 'meetings' } });
    expect(out.tags).toBe('meetings');
  });

  it('needs something to change', async () => {
    await expect(appTester(perform, { authData, inputData: { transcriptionId: id, name: '  ' } })).rejects.toThrow(/new name, metadata or tags/);
  });

  it('treats empty inputs as nothing to change, as Zapier sends them uncleaned', async () => {
    const inputData = { transcriptionId: id, name: '', addTags: [''], removeTags: [], metadata_location: '', metadata_episode: '', metadataCustom: {}, clearMetadata: [] };
    await expect(appTester(perform, { authData, inputData })).rejects.toThrow(/new name, metadata or tags/);
  });

  it('keeps Rename a Transcription working as before', async () => {
    api().patch(`/v1/transcriptions/${id}`, { name: 'Renamed' }).reply(200, transcription({ name: 'Renamed' }));
    const out = await appTester(App.creates.rename_transcription.operation.perform, { authData, inputData: { transcriptionId: id, name: 'Renamed' } });
    expect(out.name).toBe('Renamed');
  });
});

describe('empty inputs on create', () => {
  it('sends only the defaults when every optional field is empty', async () => {
    let body;
    api()
      .post('/v1/transcriptions', (b) => {
        body = b;
        return true;
      })
      .reply(200, transcription());
    const inputData = { url: 'https://example.com/a.mp3', name: '', spokenLanguage: '', speakerLabels: '', summary: '', tags: [], metadata_externalRef: '', metadata_episode: '', metadataCustom: {} };
    await appTester(App.creates.transcribe_link.operation.perform, { authData, inputData });
    expect(body).toEqual({ settings: { speakerLabels: 'auto' }, shareLink: false, url: 'https://example.com/a.mp3' });
  });
});
