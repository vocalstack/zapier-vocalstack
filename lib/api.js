'use strict';

const { version } = require('../package.json');

const API_BASE = 'https://api.vocalstack.com';
const APP_URL = 'https://vocalstack.com';

const isApiUrl = (url) => typeof url === 'string' && (url === API_BASE || url.startsWith(`${API_BASE}/`));

const addHeaders = (request, z, bundle) => {
  if (!isApiUrl(request.url)) return request;
  request.headers = request.headers || {};
  const key = bundle.authData && bundle.authData.apiKey;
  if (key) request.headers.Authorization = `Bearer ${String(key).trim()}`;
  request.headers['User-Agent'] = `vocalstack-zapier/${version}`;
  request.headers['X-VocalStack-Client'] = `zapier/${version}`;
  if (!request.headers.Accept && !request.headers.accept) request.headers.Accept = 'application/json';
  return request;
};

const parseBody = (response) => {
  if (response.data && typeof response.data === 'object') return response.data;
  if (typeof response.content !== 'string' || !response.content) return undefined;
  try {
    return JSON.parse(response.content);
  } catch (e) {
    return undefined;
  }
};

const errorFor = (z, status, body, retryAfter) => {
  const code = body && typeof body.code === 'string' ? body.code : `http_${status}`;
  let message = body && typeof body.message === 'string' && body.message ? body.message : `VocalStack answered HTTP ${status}.`;
  if (status === 401) {
    message = `${message} Check the API key in this connection: create a new one in the VocalStack Dashboard under API keys (${APP_URL}).`;
  }
  if (status === 429) return new z.errors.ThrottledError(message, Number(retryAfter) || 60);
  if (status === 402) return new z.errors.Error(`${message} Add credit or change your plan in the VocalStack Dashboard (${APP_URL}).`, code, status);
  return new z.errors.Error(message, code, status);
};

const handleErrors = (response, z) => {
  if (response.status < 400 || !isApiUrl(response.request && response.request.url)) return response;
  if (response.request && response.request.raw) return response;
  const retryAfter = response.headers && response.headers.get ? response.headers.get('retry-after') : undefined;
  throw errorFor(z, response.status, parseBody(response), retryAfter);
};

const statusOfError = (e) => {
  try {
    return JSON.parse(e.message).status;
  } catch (x) {
    return undefined;
  }
};

const url = (path) => `${API_BASE}${path}`;

const segment = (id) => {
  const s = String(id == null ? '' : id).trim();
  if (!s) throw new Error('A transcription ID is required.');
  return encodeURIComponent(s);
};

const get = async (z, path, params) => {
  const response = await z.request({ url: url(path), method: 'GET', params: clean(params) });
  return response.data;
};

const send = async (z, method, path, body) => {
  const response = await z.request({ url: url(path), method, body: body === undefined ? undefined : body, headers: body === undefined ? {} : { 'Content-Type': 'application/json' } });
  return response.data;
};

const clean = (o) => {
  const out = {};
  for (const [k, v] of Object.entries(o || {})) if (v !== undefined && v !== null && v !== '') out[k] = v;
  return out;
};

module.exports = { API_BASE, APP_URL, addHeaders, handleErrors, errorFor, url, segment, get, send, clean, parseBody, statusOfError };
