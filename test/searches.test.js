'use strict';

const { App, appTester, authData, api, transcription } = require('./helpers');

const perform = App.searches.find_transcription.operation.perform;
const id = transcription().id;

describe('Find Transcription', () => {
  it('finds by ID with text and summary', async () => {
    api().get(`/v1/transcriptions/${id}`).reply(200, transcription());
    api().get(`/v1/transcriptions/${id}/export`).query({ format: 'txt', timestamps: 'off' }).reply(200, 'Full text.');
    const out = await appTester(perform, { authData, inputData: { transcriptionId: id } });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ id, status: 'finished', summary: 'The team agreed on a launch date.', text: 'Full text.' });
  });

  it('returns nothing for an unknown ID', async () => {
    api().get('/v1/transcriptions/missing').reply(404, { defined: true, code: 'not_found', status: 404, message: 'No such transcription.', data: {} });
    expect(await appTester(perform, { authData, inputData: { transcriptionId: 'missing' } })).toEqual([]);
  });

  it('searches names first, without text when asked', async () => {
    api().get('/v1/transcriptions').query({ lifecycle: 'active', q: 'team meeting', limit: '1' }).reply(200, { transcriptions: [transcription()] });
    api().get(`/v1/transcriptions/${id}`).reply(200, transcription());
    const out = await appTester(perform, { authData, inputData: { query: 'team meeting', includeText: 'false' } });
    expect(out[0]).toMatchObject({ id, text: null });
  });

  it('falls back to what was said, translated when asked', async () => {
    api().get('/v1/transcriptions').query({ lifecycle: 'active', q: 'launch date', limit: '1' }).reply(200, { transcriptions: [] });
    api().get('/v1/search').query({ q: 'launch date', limit: '1' }).reply(200, { query: 'launch date', queryEn: 'launch date', hits: [{ transcriptionId: id, text: 'the launch date', score: 1 }] });
    api().get(`/v1/transcriptions/${id}`).reply(200, transcription());
    api().get(`/v1/transcriptions/${id}/export`).query({ format: 'txt', timestamps: 'off', lang: 'fr' }).reply(200, 'Texte.');
    const out = await appTester(perform, { authData, inputData: { query: 'launch date', language: 'fr' } });
    expect(out[0].text).toBe('Texte.');
  });

  it('returns nothing when no transcription matches', async () => {
    api().get('/v1/transcriptions').query(true).reply(200, { transcriptions: [] });
    api().get('/v1/search').query(true).reply(200, { query: 'x', queryEn: 'x', hits: [] });
    expect(await appTester(perform, { authData, inputData: { query: 'zzz' } })).toEqual([]);
  });

  it('needs an ID or words', async () => {
    await expect(appTester(perform, { authData, inputData: {} })).rejects.toThrow(/Transcription ID or words/);
  });
});
