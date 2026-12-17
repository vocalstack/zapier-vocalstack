'use strict';

const { App, appTester, authData, api } = require('./helpers');

describe('authentication', () => {
  it('tests the key with GET /v1/me', async () => {
    const me = {
      principalId: 'p1',
      displayName: 'Ana Pop',
      principals: ['p1'],
      scopes: ['read', 'write'],
      reach: 'own',
      staff: false,
      workspace: { id: 'p1', name: 'Personal workspace', personal: true, iconUrl: null },
    };
    api().get('/v1/me').reply(200, me);
    const result = await appTester(App.authentication.test, { authData });
    expect(result.displayName).toBe('Ana Pop');
  });

  it('labels the connection with the person and a non-personal workspace', () => {
    const label = App.authentication.connectionLabel;
    expect(label({}, { inputData: { displayName: 'Ana Pop', workspace: { name: 'Acme', personal: false } } })).toBe('Ana Pop (Acme)');
    expect(label({}, { inputData: { displayName: 'Ana Pop', workspace: { name: 'Personal', personal: true } } })).toBe('Ana Pop');
    expect(label({}, { inputData: { displayName: '', workspace: { name: 'Acme', personal: false } } })).toBe('Acme');
    expect(label({}, { inputData: { displayName: '', principalId: '3f2a91c0-1111-2222-3333-444455556666', workspace: { name: 'Personal', personal: true } } })).toBe('Account 3f2a91c0');
  });

  it('turns a 401 into a readable error', async () => {
    api().get('/v1/me').reply(401, { defined: true, code: 'invalid_token', status: 401, message: 'This API key is not valid.', data: {} });
    await expect(appTester(App.authentication.test, { authData })).rejects.toThrow(/This API key is not valid\..*API keys/);
  });

  it('never sends the key to hosts other than the API', () => {
    const req = App.beforeRequest[0]({ url: 'https://files.example.com/a.mp3', headers: {} }, {}, { authData });
    expect(req.headers.Authorization).toBeUndefined();
    const own = App.beforeRequest[0]({ url: 'https://api.vocalstack.com/v1/me', headers: {} }, {}, { authData });
    expect(own.headers.Authorization).toBe('Bearer vs_test_key_123');
  });
});
