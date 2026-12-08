# VocalStack for Zapier

The [VocalStack](https://vocalstack.com) integration for [Zapier](https://zapier.com): transcribe, translate and export audio and video in about 100 languages, with speaker labels.

- **Triggers:** New Transcription, New Finished Transcription (optionally only for one tag)
- **Actions:** Transcribe a Link, Transcribe a File, Translate, Export, Rename, Update and Delete a Transcription
- **Search:** Find Transcription (by name, External ID, tag or metadata)

Sign in with a VocalStack API key from the Dashboard. Transcriptions are billed to the key's workspace.

## Development

```
npm ci
npm test
```

## Releasing

Bump only the patch number of `version` in package.json (1.0.0 → 1.0.1) and push to main. CI runs the tests and `zapier validate`, then pushes any version not yet on Zapier and tags it. A new minor or major version is refused by CI.

## License

MIT
