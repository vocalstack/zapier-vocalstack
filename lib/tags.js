'use strict';

const api = require('./api');

const listTags = async (z) => {
  const out = [];
  let cursor;
  for (let i = 0; i < 50; i += 1) {
    const page = await api.get(z, '/v1/tags', { cursor });
    out.push(...((page && page.tags) || []));
    cursor = page && page.nextCursor;
    if (!cursor) break;
  }
  return out;
};

const namesOf = (v) => {
  if (v === undefined || v === null || v === '') return [];
  const list = Array.isArray(v) ? v : String(v).split(',');
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    const name = String(raw).trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push(name);
  }
  return out;
};

const applyTags = async (z, t, addRaw, removeRaw) => {
  const add = namesOf(addRaw);
  const remove = namesOf(removeRaw).filter((n) => !add.some((a) => a.toLowerCase() === n.toLowerCase()));
  if (!add.length && !remove.length) return t;
  const all = await listTags(z);
  const byName = new Map(all.map((tag) => [String(tag.name).toLowerCase(), tag]));
  const current = Array.isArray(t.tags) ? [...t.tags] : [];
  for (const name of add) {
    let tag = byName.get(name.toLowerCase());
    if (!tag) {
      tag = await api.send(z, 'POST', '/v1/tags', { name });
      byName.set(name.toLowerCase(), tag);
    }
    await api.send(z, 'POST', `/v1/tags/${encodeURIComponent(tag.id)}/transcriptions`, { add: [t.id] });
    if (!current.some((x) => x.id === tag.id)) current.push({ id: tag.id, name: tag.name, color: tag.color });
  }
  for (const name of remove) {
    const tag = byName.get(name.toLowerCase());
    if (!tag) continue;
    await api.send(z, 'POST', `/v1/tags/${encodeURIComponent(tag.id)}/transcriptions`, { remove: [t.id] });
    const i = current.findIndex((x) => x.id === tag.id);
    if (i >= 0) current.splice(i, 1);
  }
  return { ...t, tags: current };
};

module.exports = { listTags, applyTags, namesOf };
