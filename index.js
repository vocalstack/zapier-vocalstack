'use strict';

const { version } = require('./package.json');
const { version: platformVersion } = require('zapier-platform-core');

const authentication = require('./authentication');
const api = require('./lib/api');
const hydrators = require('./hydrators');

const newTranscription = require('./triggers/new_transcription');
const newFinishedTranscription = require('./triggers/new_finished_transcription');
const languages = require('./triggers/languages');
const tagList = require('./triggers/tag_list');
const metadataFieldList = require('./triggers/metadata_field_list');
const externalIdList = require('./triggers/external_id_list');

const transcribeLink = require('./creates/transcribe_link');
const transcribeFile = require('./creates/transcribe_file');
const translateTranscription = require('./creates/translate_transcription');
const exportTranscription = require('./creates/export_transcription');
const renameTranscription = require('./creates/rename_transcription');
const updateTranscription = require('./creates/update_transcription');
const deleteTranscription = require('./creates/delete_transcription');

const findTranscription = require('./searches/find_transcription');

const strip = ({ key, noun, display, operation }) => ({ key, noun, display, operation });

module.exports = {
  version,
  platformVersion,
  authentication,
  flags: { cleanInputData: false },
  beforeRequest: [api.addHeaders],
  afterResponse: [api.handleErrors],
  hydrators,
  triggers: {
    [newFinishedTranscription.key]: strip(newFinishedTranscription),
    [newTranscription.key]: strip(newTranscription),
    [languages.spoken.key]: languages.spoken,
    [languages.translation.key]: languages.translation,
    [tagList.key]: tagList,
    [metadataFieldList.key]: metadataFieldList,
    [externalIdList.key]: externalIdList,
  },
  creates: {
    [transcribeLink.key]: strip(transcribeLink),
    [transcribeFile.key]: strip(transcribeFile),
    [translateTranscription.key]: strip(translateTranscription),
    [exportTranscription.key]: strip(exportTranscription),
    [renameTranscription.key]: strip(renameTranscription),
    [updateTranscription.key]: strip(updateTranscription),
    [deleteTranscription.key]: strip(deleteTranscription),
  },
  searches: {
    [findTranscription.key]: strip(findTranscription),
  },
  searchOrCreates: {},
};
