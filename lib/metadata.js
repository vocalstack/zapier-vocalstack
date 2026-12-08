'use strict';

const api = require('./api');

const SYSTEM = [
  { key: 'recordedAt', label: 'Recorded At', kind: 'date', helpText: 'When it was recorded: a date (`2026-03-14`) or a date and time (`2026-03-14T09:30:00Z`).' },
  { key: 'location', label: 'Location', kind: 'text', helpText: 'Where it was recorded.' },
  { key: 'event', label: 'Event', kind: 'text', helpText: 'The event it belongs to, such as a conference or a service.' },
  { key: 'description', label: 'Description', kind: 'long_text', helpText: 'A description of the recording.' },
  { key: 'externalId', label: 'External ID', kind: 'text', helpText: "Your own system's ID for it, such as a CMS entry or CRM record ID. Unique in the workspace: another transcription with the same ID is refused." },
  { key: 'externalUrl', label: 'External URL', kind: 'link', helpText: 'A link to it in your own system.' },
  { key: 'episode', label: 'Episode', kind: 'number', helpText: 'An episode number.' },
  { key: 'license', label: 'License', kind: 'text', helpText: 'Its license, such as `CC BY 4.0`.' },
];

const SYSTEM_KEYS = new Set(SYSTEM.map((f) => f.key));
const inputKeyOf = (key) => (key === 'externalId' ? 'metadata_externalRef' : `metadata_${key}`);
const CUSTOM_PREFIX = 'metadataCustom__';

const systemInputFields = () =>
  SYSTEM.map((f) => ({
    key: inputKeyOf(f.key),
    label: `Metadata: ${f.label}`,
    required: false,
    type: f.kind === 'long_text' ? 'text' : f.kind === 'number' ? 'number' : 'string',
    helpText: f.helpText,
  }));

const listFields = async (z) => {
  const r = await api.get(z, '/v1/metadata-fields');
  return (r && r.fields) || [];
};

const zapierType = (type) => {
  if (type === 'number') return 'number';
  if (type === 'boolean') return 'boolean';
  if (type === 'datetime') return 'datetime';
  if (type === 'long_text') return 'text';
  return 'string';
};

const customInputFields = async (z) => {
  let fields;
  try {
    fields = await listFields(z);
  } catch (e) {
    return [];
  }
  return fields
    .filter((f) => !f.system)
    .sort((a, b) => (a.position || 0) - (b.position || 0))
    .map((f) => {
      const out = { key: `${CUSTOM_PREFIX}${f.key}`, label: `Metadata: ${f.label}`, required: false, type: zapierType(f.type) };
      if ((f.type === 'choice' || f.type === 'multi_choice') && Array.isArray(f.options) && f.options.length) out.choices = f.options;
      if (f.type === 'multi_choice') out.list = true;
      if (f.type === 'date') out.helpText = 'A date such as `2026-03-14`.';
      if (f.type === 'link') out.helpText = 'A link (URL).';
      return out;
    });
};

const extraField = {
  key: 'metadataCustom',
  label: 'Metadata: Other Fields',
  dict: true,
  required: false,
  helpText: 'Your own metadata fields by key, such as `preacher` → `John Smith`. A key the workspace has no field for yet creates one (a text field). For a field with several choices, separate them with commas.',
};

const tagsField = (key, label, helpText) => ({
  key,
  label,
  list: true,
  required: false,
  dynamic: 'tag_list.name.name',
  helpText,
});

const metadataInputFields = (opts = {}) => {
  const out = [...systemInputFields(), customInputFields, extraField];
  if (opts.clear) {
    out.push({
      key: 'clearMetadata',
      label: 'Metadata: Clear Fields',
      list: true,
      required: false,
      dynamic: 'metadata_field_list.key.label',
      helpText: 'Metadata fields to empty, by key. Fields left empty above stay as they are.',
    });
  }
  return out;
};

const empty = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0);

const splitList = (v) => (Array.isArray(v) ? v : String(v).split(',')).map((s) => String(s).trim()).filter(Boolean);

const toBool = (v) => {
  if (typeof v === 'boolean') return v;
  const s = String(v).trim().toLowerCase();
  if (['true', 'yes', '1', 'on'].includes(s)) return true;
  if (['false', 'no', '0', 'off'].includes(s)) return false;
  return undefined;
};

const coerce = (z, key, value, type) => {
  if (type === 'number') {
    const n = Number(typeof value === 'string' ? value.trim() : value);
    if (!Number.isFinite(n)) throw new z.errors.Error(`Metadata field "${key}" needs a number.`, 'invalid_input', 400);
    return n;
  }
  if (type === 'boolean') {
    const b = toBool(value);
    if (b === undefined) throw new z.errors.Error(`Metadata field "${key}" needs yes or no.`, 'invalid_input', 400);
    return b;
  }
  if (type === 'multi_choice') return splitList(value);
  return Array.isArray(value) ? value.join(', ') : String(value).trim();
};

const metadataFrom = async (z, input) => {
  const metadata = {};
  for (const f of SYSTEM) {
    const v = input[inputKeyOf(f.key)];
    if (empty(v)) continue;
    metadata[f.key] = coerce(z, f.label, v, f.kind === 'number' ? 'number' : 'text');
  }
  const raw = {};
  for (const [k, v] of Object.entries(input)) {
    if (k.startsWith(CUSTOM_PREFIX) && !empty(v)) raw[k.slice(CUSTOM_PREFIX.length)] = v;
  }
  const dict = input.metadataCustom && typeof input.metadataCustom === 'object' ? input.metadataCustom : {};
  for (const [k, v] of Object.entries(dict)) {
    const key = String(k).trim();
    if (!key || empty(v)) continue;
    if (SYSTEM_KEYS.has(key)) {
      if (metadata[key] === undefined) metadata[key] = coerce(z, key, v, key === 'episode' ? 'number' : 'text');
      continue;
    }
    if (raw[key] === undefined) raw[key] = v;
  }
  const clear = input.clearMetadata ? splitList(input.clearMetadata) : [];
  const custom = {};
  if (Object.keys(raw).length) {
    let types = {};
    try {
      for (const f of await listFields(z)) types[f.key.toLowerCase()] = f.type;
    } catch (e) {
      types = {};
    }
    for (const [k, v] of Object.entries(raw)) custom[k] = coerce(z, k, v, types[k.toLowerCase()] || 'text');
  }
  for (const key of clear) {
    if (SYSTEM_KEYS.has(key)) {
      if (metadata[key] === undefined) metadata[key] = null;
    } else if (custom[key] === undefined) custom[key] = null;
  }
  if (Object.keys(custom).length) metadata.custom = custom;
  return Object.keys(metadata).length ? metadata : undefined;
};

const OUTPUT_FIELDS = [
  ...SYSTEM.map((f) => ({ key: `metadata__${f.key}`, label: `Metadata: ${f.label}`, type: f.kind === 'number' ? 'number' : 'string' })),
];

const SAMPLE = {
  recordedAt: '2026-11-18',
  location: 'Main office',
  event: 'Weekly team meeting',
  externalId: 'crm-48213',
  custom: { project: 'Spring launch' },
};

module.exports = { SYSTEM, SYSTEM_KEYS, inputKeyOf, CUSTOM_PREFIX, metadataInputFields, customInputFields, metadataFrom, listFields, tagsField, splitList, OUTPUT_FIELDS, SAMPLE };
