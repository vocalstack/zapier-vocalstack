'use strict';

const { App, appTester, authData, api, transcription, nock } = require('./helpers');

const queued = (over = {}) =>
  transcription({ state: 'processing', title: null, summary: null, job: { state: 'queued', progress: { pct: 0 }, source: { kind: 'url', name: 'x', url: 'https://example.com/a.mp3' } }, ...over });

describe('Transcribe a Link', () => {
  it('posts the link with its settings', async () => {
    api()
      .post('/v1/transcriptions', {
        url: 'https://example.com/a.mp3',
        name: 'Interview',
        shareLink: false,
        settings: { speakerLabels: 'on', spokenLanguage: 'es', summary: true, title: true },
      })
      .reply(201, queued({ name: 'Interview' }));
    const out = await appTester(App.creates.transcribe_link.operation.perform, {
      authData,
      inputData: { url: ' https://example.com/a.mp3 ', name: 'Interview', spokenLanguage: 'es', speakerLabels: 'on', summary: 'true' },
    });
    expect(out).toMatchObject({ name: 'Interview', status: 'processing', jobState: 'queued', kind: 'link' });
  });

  it('reads the job when the answer has none and defaults speaker labels', async () => {
    api().post('/v1/transcriptions', { url: 'https://youtu.be/abc', shareLink: false, settings: { speakerLabels: 'auto' } }).reply(201, transcription({ job: null, state: 'processing' }));
    api().get(`/v1/transcriptions/${transcription().id}/job`).reply(200, { state: 'fetching', progress: { pct: 5 }, source: { kind: 'site', name: 'Video', url: 'https://youtu.be/abc', site: 'youtube' } });
    const out = await appTester(App.creates.transcribe_link.operation.perform, { authData, inputData: { url: 'https://youtu.be/abc' } });
    expect(out).toMatchObject({ jobState: 'fetching', sourceSite: 'youtube', status: 'processing' });
  });

  it('shows the API message on an error', async () => {
    api().post('/v1/transcriptions').reply(400, { defined: true, code: 'invalid_options', status: 400, message: 'input.url is not a URL we can fetch.', data: {} });
    await expect(appTester(App.creates.transcribe_link.operation.perform, { authData, inputData: { url: 'nope' } })).rejects.toThrow(/input\.url is not a URL we can fetch\./);
  });

  it('asks to add credit on 402', async () => {
    api().post('/v1/transcriptions').reply(402, { defined: true, code: 'insufficient_credit', status: 402, message: 'Not enough credit.', data: {} });
    await expect(appTester(App.creates.transcribe_link.operation.perform, { authData, inputData: { url: 'https://example.com/a.mp3' } })).rejects.toThrow(/Not enough credit\. Add credit/);
  });
});

describe('Transcribe a File', () => {
  it('downloads the Zapier file without our key and uploads it as multipart', async () => {
    nock('https://files.example.com', { badheaders: ['authorization'] })
      .get('/stash/abc')
      .reply(200, Buffer.from('ID3fakeaudio'), { 'Content-Type': 'audio/mpeg', 'Content-Disposition': 'attachment; filename="talk.mp3"', 'Content-Length': '12' });
    let body = '';
    api()
      .matchHeader('content-type', /^multipart\/form-data; boundary=/)
      .post('/v1/transcriptions', (b) => {
        body = typeof b === 'string' ? b : JSON.stringify(b);
        return true;
      })
      .reply(201, transcription({ state: 'processing', job: { state: 'queued', progress: { pct: 0 }, source: { kind: 'file', name: 'talk.mp3' } } }));
    const out = await appTester(App.creates.transcribe_file.operation.perform, {
      authData,
      inputData: { file: 'https://files.example.com/stash/abc', speakerLabels: 'off' },
    });
    expect(body).toContain('name="options"');
    expect(body).toContain('{"settings":{"speakerLabels":"off"},"shareLink":false}');
    expect(body).toMatch(/name="file"; filename="talk\.mp3"/);
    expect(body).toContain('Content-Type: audio/mpeg');
    expect(body).toContain('ID3fakeaudio');
    expect(out).toMatchObject({ kind: 'file', sourceName: 'talk.mp3', status: 'processing' });
  });

  it('buffers a download without a length and takes the name given', async () => {
    nock('https://files.example.com').get('/x').reply(200, () => Buffer.from('RIFFwav'), { 'Content-Type': 'audio/wav' });
    let body = '';
    api()
      .post('/v1/transcriptions', (b) => {
        body = String(b);
        return true;
      })
      .reply(201, transcription({ job: { state: 'queued', progress: { pct: 0 }, source: { kind: 'file', name: 'call.wav' } } }));
    await appTester(App.creates.transcribe_file.operation.perform, { authData, inputData: { file: 'https://files.example.com/x', fileName: 'call.wav' } });
    expect(body).toMatch(/filename="call\.wav"/);
    expect(body).toContain('RIFFwav');
  });

  it('fails readably when the file cannot be downloaded', async () => {
    nock('https://files.example.com').get('/gone').reply(404, 'no');
    await expect(appTester(App.creates.transcribe_file.operation.perform, { authData, inputData: { file: 'https://files.example.com/gone' } })).rejects.toThrow(/Could not download the file \(HTTP 404\)/);
  });
});

describe('Translate a Transcription', () => {
  const id = transcription().id;

  it('exports plain text in the target language', async () => {
    api().get(`/v1/transcriptions/${id}`).reply(200, transcription());
    api().get(`/v1/transcriptions/${id}/export`).query({ format: 'txt', timestamps: 'off', lang: 'es' }).reply(200, 'Hola a todos.', { 'Content-Type': 'text/plain' });
    const out = await appTester(App.creates.translate_transcription.operation.perform, { authData, inputData: { transcriptionId: id, language: 'ES' } });
    expect(out).toEqual({ id, name: 'Weekly team meeting', language: 'es', spokenLanguage: 'en', translated: true, text: 'Hola a todos.' });
  });

  it('returns the original text for the spoken language', async () => {
    api().get(`/v1/transcriptions/${id}`).reply(200, transcription());
    api().get(`/v1/transcriptions/${id}/export`).query({ format: 'txt', timestamps: 'line' }).reply(200, 'Hello all.');
    const out = await appTester(App.creates.translate_transcription.operation.perform, { authData, inputData: { transcriptionId: id, language: 'en-GB', timestamps: 'line' } });
    expect(out).toMatchObject({ translated: false, text: 'Hello all.' });
  });

  it('refuses an unfinished transcription', async () => {
    api().get(`/v1/transcriptions/${id}`).reply(200, transcription({ job: { state: 'transcribing', progress: { pct: 30 } } }));
    await expect(appTester(App.creates.translate_transcription.operation.perform, { authData, inputData: { transcriptionId: id, language: 'fr' } })).rejects.toThrow(/not finished yet \(processing, 30%\)/);
  });
});

describe('Export a Transcription', () => {
  const id = transcription().id;

  it('returns the content and a lazy file for a text format', async () => {
    api().get(`/v1/transcriptions/${id}`).reply(200, transcription());
    api()
      .get(`/v1/transcriptions/${id}/export`)
      .query({ format: 'srt', lang: 'de', speakerLabels: 'on', summary: 'true' })
      .reply(200, '1\n00:00:00,000 --> 00:00:02,000\nHallo.\n', { 'Content-Type': 'application/x-subrip', 'Content-Disposition': "attachment; filename=\"meeting.de.srt\"; filename*=UTF-8''Meeting%20%C3%BC.de.srt" });
    const out = await appTester(App.creates.export_transcription.operation.perform, {
      authData,
      inputData: { transcriptionId: id, format: 'srt', language: 'de', speakerLabels: 'on', includeSummary: 'true' },
    });
    expect(out).toMatchObject({ format: 'srt', language: 'de', fileName: 'Meeting ü.de.srt', partial: false, status: 'finished' });
    expect(out.content).toContain('Hallo.');
    expect(out.file).toMatch(/^hydrate\|\|\|/);
  });

  it('returns only a lazy file for PDF', async () => {
    api().get(`/v1/transcriptions/${id}`).reply(200, transcription({ name: 'Q3: plan/review' }));
    const out = await appTester(App.creates.export_transcription.operation.perform, { authData, inputData: { transcriptionId: id, format: 'pdf' } });
    expect(out).toMatchObject({ content: null, fileName: 'Q3 plan review.pdf' });
    expect(out.file).toMatch(/^hydrate\|\|\|/);
  });

  it('stashes the export file when hydrated', async () => {
    const stashed = [];
    const response = { status: 200, headers: { get: () => null } };
    const fakeZ = {
      request: async (req) => {
        stashed.push(req);
        return response;
      },
      stashFile: async (r, len, name) => {
        expect(r).toBe(response);
        return `https://stash.example.com/${name}`;
      },
      errors: {},
    };
    const url = await App.hydrators.exportFile(fakeZ, { inputData: { id, format: 'pdf', lang: 'fr', fileName: 'x.pdf' } });
    expect(url).toBe('https://stash.example.com/x.pdf');
    expect(stashed[0]).toMatchObject({ url: `https://api.vocalstack.com/v1/transcriptions/${id}/export`, raw: true, params: { format: 'pdf', lang: 'fr' } });
  });
});

describe('Rename and Delete', () => {
  const id = transcription().id;

  it('renames with PATCH', async () => {
    api().patch(`/v1/transcriptions/${id}`, { name: 'New name' }).reply(200, transcription({ name: 'New name' }));
    const out = await appTester(App.creates.rename_transcription.operation.perform, { authData, inputData: { transcriptionId: id, name: ' New name ' } });
    expect(out.name).toBe('New name');
  });

  it('deletes by moving it to the trash', async () => {
    api().post(`/v1/transcriptions/${id}/archive`).reply(200, transcription({ lifecycle: 'archived', archivedAt: '2026-11-19T10:02:00Z', purgeAfter: '2026-12-19T10:02:00Z' }));
    const out = await appTester(App.creates.delete_transcription.operation.perform, { authData, inputData: { transcriptionId: id } });
    expect(out).toEqual({ id, name: 'Weekly team meeting', deleted: true, deletedAt: '2026-11-19T10:02:00Z', restorableUntil: '2026-12-19T10:02:00Z' });
  });

  it('explains why a live transcription cannot be deleted', async () => {
    api().post(`/v1/transcriptions/${id}/archive`).reply(409, { defined: true, code: 'invalid_state', status: 409, message: 'This transcription is recording; stop the recording first.', data: {} });
    await expect(appTester(App.creates.delete_transcription.operation.perform, { authData, inputData: { transcriptionId: id } })).rejects.toThrow(/stop the recording first/);
  });
});
