'use strict';

const commonFields = [
  {
    key: 'name',
    label: 'Name',
    required: false,
    helpText: 'A name for the transcription in VocalStack. Leave empty to use the file name or the link.',
  },
  {
    key: 'spokenLanguage',
    label: 'Spoken Language',
    required: false,
    dynamic: 'spoken_language.id.name',
    helpText: 'The language spoken in the recording. Leave empty and VocalStack detects it.',
  },
  {
    key: 'speakerLabels',
    label: 'Speaker Labels',
    required: false,
    default: 'auto',
    choices: [
      { value: 'auto', sample: 'auto', label: 'When needed (once a second speaker is heard)' },
      { value: 'on', sample: 'on', label: 'On (label every line)' },
      { value: 'off', sample: 'off', label: 'Off' },
    ],
    helpText: 'Whether lines say who spoke them.',
  },
  {
    key: 'summary',
    label: 'Write a Summary',
    type: 'boolean',
    required: false,
    default: 'false',
    helpText: 'Yes writes an AI title and summary once the transcription finishes. Recordings shorter than a minute get none.',
  },
];

const bool = (v) => v === true || v === 'true' || v === 'yes' || v === '1';

const optionsFrom = (input) => {
  const settings = { speakerLabels: ['auto', 'on', 'off'].includes(input.speakerLabels) ? input.speakerLabels : 'auto' };
  if (input.spokenLanguage) settings.spokenLanguage = String(input.spokenLanguage).trim();
  if (bool(input.summary)) {
    settings.summary = true;
    settings.title = true;
  }
  const options = { settings, shareLink: false };
  if (input.name && String(input.name).trim()) options.name = String(input.name).trim();
  return options;
};

module.exports = { commonFields, optionsFrom, bool };
