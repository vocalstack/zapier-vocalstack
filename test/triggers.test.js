'use strict';

const { App, appTester, authData, api, transcription } = require('./helpers');

describe('triggers', () => {
  it('New Transcription lists the newest 100 active transcriptions', async () => {
    api()
      .get('/v1/transcriptions')
      .query({ lifecycle: 'active', limit: '100' })
      .reply(200, { transcriptions: [transcription(), transcription({ id: 'b', state: 'processing', job: { state: 'transcribing', progress: { pct: 40 } } })], nextCursor: null });
    const items = await appTester(App.triggers.new_transcription.operation.perform, { authData });
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ id: '0193f5a2-7c41-7b9e-9d1a-3f2c6e8b4a10', status: 'finished', kind: 'link', tags: 'meetings', summary: 'The team agreed on a launch date.' });
    expect(items[1]).toMatchObject({ id: 'b', status: 'processing', jobProgressPct: 40 });
  });

  it('New Finished Transcription keeps only finished ones and adds lazy text', async () => {
    api()
      .get('/v1/transcriptions')
      .query({ lifecycle: 'active', limit: '100' })
      .reply(200, {
        transcriptions: [
          transcription({ id: 'done-file' }),
          transcription({ id: 'running', job: { state: 'transcribing', progress: { pct: 10 } } }),
          transcription({ id: 'failed', job: { state: 'failed', error: 'no audio', progress: { pct: 0 } } }),
          transcription({ id: 'live-final', live: true, job: null, state: 'finalized' }),
          transcription({ id: 'live-on', live: true, job: null, state: 'live' }),
        ],
      });
    const items = await appTester(App.triggers.new_finished_transcription.operation.perform, { authData });
    expect(items.map((i) => i.id)).toEqual(['done-file', 'live-final']);
    expect(items[1].kind).toBe('live');
    expect(typeof items[0].text).toBe('string');
    expect(items[0].text).toMatch(/^hydrate\|\|\|/);
  });

  it('hydrates the transcript text from a plain-text export', async () => {
    api()
      .get('/v1/transcriptions/abc/export')
      .query({ format: 'txt', timestamps: 'off' })
      .reply(200, 'Hello there.\nGeneral Kenobi.', { 'Content-Type': 'text/plain; charset=utf-8' });
    const text = await appTester(App.hydrators.transcriptText, { authData, inputData: { id: 'abc' } });
    expect(text).toBe('Hello there.\nGeneral Kenobi.');
  });

  it('lists spoken and translation languages for dropdowns', async () => {
    const body = {
      languages: [
        { code: 'es', name: 'Spanish', native: 'Español', transcription: true, translation: true, voice: false },
        { code: 'yue', name: 'Cantonese', native: '粵語', transcription: true, translation: false, voice: false },
        { code: 'en', name: 'English', native: 'English', transcription: true, translation: true, voice: false },
      ],
      transcription: ['es', 'yue', 'en'],
      translation: ['es', 'en'],
      voice: [],
    };
    api().get('/v1/languages').times(2).reply(200, body);
    const spoken = await appTester(App.triggers.spoken_language.operation.perform, { authData });
    const translation = await appTester(App.triggers.translation_language.operation.perform, { authData });
    expect(spoken.map((l) => l.id)).toEqual(['yue', 'en', 'es']);
    expect(translation).toEqual([
      { id: 'en', name: 'English' },
      { id: 'es', name: 'Spanish (Español)' },
    ]);
  });
});
