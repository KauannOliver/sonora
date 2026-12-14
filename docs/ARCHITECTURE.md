# Architecture and local operation

Sonora has two product flows in one Next.js application. Voice handles text-to-speech; Scribe handles transcription and review. Shared UI state, local history and provider configuration support both flows.

```mermaid
flowchart LR
  Input[Text or audio] --> UI[React workspace]
  UI --> Validate[Next.js route validation]
  UI --> Blob[Temporary private Blob]
  Blob --> Validate
  Validate --> Redis[Shared Redis quotas]
  Validate --> TTS[ElevenLabs synthesis]
  Validate --> STT[Groq transcription]
  TTS --> Review[Playback or transcript review]
  STT --> Review
  Review --> History[Browser-local history]
  Review --> Export[Download or export]
```

## Component boundaries

- `components/tts`: text input, voice selection, playback and generation results.
- `components/transcribe`: batch input, transcript review and history.
- `components/api-keys`: local key configuration and quota feedback.
- `app/api`: provider-facing route handlers and request validation.
- `lib/server`: provider clients, quota handling, request helpers and runtime defaults.
- `lib/transcripts.ts`: browser-side transcript persistence and export support.
- `scripts/transcribe.py`: a separate CLI helper, not the web application's background worker.

## Credentials and data

Server defaults come only from `ELEVENLABS_API_KEY`, `GROQ_API_KEYS` or `GROQ_API_KEY`. Missing configuration does not activate an embedded fallback. User keys stay in the current session unless the user chooses browser persistence. Audio over 4 MB is uploaded to private Blob storage using a short-lived token. A one-use Redis record binds its retrieval to the initiating visitor. Retrieved audio is deleted and a daily job removes abandoned objects.

Text/audio processing uses the selected external provider. History is device-local and can be lost when browser storage is cleared. Export important material separately. Do not submit recordings or text you are not authorized to process.

## Local verification

Run `npm test`, `npm run lint`, `npm run typecheck` and `npm run build`. The Redis concurrency test runs when `SONORA_TEST_REDIS_CONTAINER=sonora-quota-verification` points to a dedicated disposable Redis container. Provider and Blob integration tests require a configured Vercel environment.

Production provider calls and private Blob integration require separate validation. Git-driven Vercel deployment is disabled; these commands do not publish the application.
