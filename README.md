# Kadam

**Move a little, your way, every week.**

Sarvam Year-End Hackathon 2026 · Resolution — Hit the Gym

English · हिन्दी · ಕನ್ನಡ

<p align="center">
  <img src="public/walking.webp" width="400" alt="Kadam onboarding illustration of an older couple walking together on a village path">
</p>

Kadam is a mobile activity diary for older adults in India's villages and small towns. A walk to the market or a game of badminton with friends counts. People can record either without learning gym terminology or typing in English. They choose a language, tap an activity and see their week take shape, one footprint at a time.

**The diary works without a Sarvam key.** Voice features are optional. Groups and exercise guidance include demos, with their limits described below.

[Try the demo](#try-the-demo) · [Sarvam AI status](#sarvam-ai-status) · [Run locally](#run-locally) · [Team and contributions](#team-and-contributions)

## Team and contributions

Kadam is a [team project](https://github.com/neel-in-prod/kadam). This [personal fork](https://github.com/talib327/kadam) documents **Talib Imteyaz's** work on `talib-development`. The team foundation included onboarding, one-tap logging, a weekly streak and Hindi and Kannada support.

| Contributions by [Talib Imteyaz (@talib327)](https://github.com/talib327) | Where to review |
| --- | --- |
| Added consecutive-day streaks, eight stages of plant growth, local activity invitations, the Exercise Companion prototype and English interface support. | [Feature commit `b89a530`](https://github.com/talib327/kadam/commit/b89a53007d4921458fa510a72a0441b07aa0d13b) |
| Integrated multilingual Bulbul greetings, browser and server audio caching, tests and documentation. | [Welcome commit `fc38f73`](https://github.com/talib327/kadam/commit/fc38f73a452b037ab10b0976ca567119270b154b) |
| Extended the voice assistant with structured intent handling, silence detection and spoken confirmation. Added controls for enabling paid features and tests with simulated provider responses. | [Voice UI](components/Speak.tsx) · [Voice logic](lib/voice) · [Server controls](lib/sarvam/config.ts) |
| Built the announcement translation adapter and local exercise narration player. Both are prototypes with dependencies described below. | [Announcements](lib/announcements) · [Audio player](lib/exercise/audioPlayer.ts) |

## Try the demo

After [local setup](#run-locally), use a sample profile to explore Kadam without a microphone or paid API calls.

1. **Today** — Choose a language, enter a first name, select walking and badminton, and complete setup. Log a walk and look for today's footprint and the small plant beside your weekly activity count.
2. **Check your diary** — Add badminton for the same day. Two entries still count as one active day. Try Undo, add yesterday's walk or time an activity with Start and Finish.
3. **Groups** — Browse invitations by locality and open a sample invitation. Joining and attendance use local data. Sharing invitation text does not sync membership across phones.
4. **Learn** — Open an Exercise Companion demo and try the playback controls. Demo sessions do not add activity logs. Exercise prompts are placeholders awaiting professional review.

The [daily streak](lib/dailyStreak.ts) counts consecutive active dates in Indian Standard Time. The [weekly run](lib/movement.ts) allows rest days against a four-day target. The [plant](lib/garden/growth.ts) counts unique active dates and reaches its final stage at 100. A missed day never shrinks it.

<!-- Add genuine mobile screenshots here once available. Label any simulated provider responses. -->

## Sarvam AI status

The table distinguishes an earlier live result from tests that substitute sample responses for Sarvam. Mocked tests check app behavior without establishing live recognition accuracy, pronunciation or translation quality.

| Feature | Implementation | What has been verified |
| --- | --- | --- |
| **Bulbul v3** · welcome | [Welcome route](app/api/welcome/route.ts) synthesizes one of nine greetings by language and time of day. | **Previously live-tested.** One English greeting returned a valid WAV. Localhost currently reports the greeting as unavailable. Live replay remains unverified. |
| **Saaras v4** · speech recognition | [Voice route](app/api/voice/route.ts) sends a recording for transcription in English, Hindi or Kannada. | **Implemented, tested with mocks.** The current end-to-end microphone flow awaits live verification. |
| **Sarvam 105B** · intent classification | The voice route converts the transcript into a [validated action](lib/voice/contract.ts) such as logging an activity, opening Learn or asking about progress. | **Implemented, tested with mocks.** Kadam calculates progress from the diary. The model does not supply the totals. |
| **Bulbul v3** · spoken confirmation | [Confirmation route](app/api/speak/route.ts) builds a localized sentence from validated entries. Replay reuses audio from the current confirmation. | **Implemented, tested with mocks.** Visual confirmation remains available if speech fails. |
| **Mayura v1** · Hindi ↔ Kannada announcements | A [translation adapter](lib/announcements/mayuraTranslator.ts) exists. The interface uses local sample translations. | **Demo only.** The [posting route](app/api/announcements/route.ts) returns HTTP 503 until authenticated membership, storage and quotas are available. |
| **Bulbul v4 Flash** · exercise narration | The [dry-run script](scripts/generate-guides.mjs) describes future audio generation. The player expects local audio files for each language and step. | **Playback prototype.** Tests use synthetic audio. No approved Bulbul exercise recordings ship with this branch. Exercise voice commands are simulated. |

### What happens when someone speaks?

For “I walked for 20 minutes and played badminton,” the intended result is two proposed entries. Only walking gets a duration. The user can decline both or tap **Yes** to save. The microphone can stop manually, after a pause on supported browsers, or at 25 seconds.

| Example request | Expected behavior when voice processing is available |
| --- | --- |
| “How many days was I active this week?” | Count distinct active dates from the local diary. |
| “Show me yoga.” | Open Learn without starting a session. |
| “Find a walking group.” | Open Groups and filter the invitation list for walking. |

## Architecture

Kadam uses the Next.js App Router, React, TypeScript, Tailwind CSS and Lucide React. The browser stores the diary. Next.js server routes handle optional Sarvam requests.

```mermaid
flowchart TD
    UI["Today · Groups · Learn"] --> Tap["Manual activity entry"]
    Tap --> Diary[("Browser diary")]
    Diary --> Week["Footprints, streaks and plant"]
    UI --> Mic["Microphone and local silence detection"]
    Mic --> Voice["Next.js voice route"]
    Voice --> STT["Saaras v4 transcription"]
    STT --> Intent["Sarvam 105B classification"]
    Intent --> Check["Validate action and entries"]
    Check --> Nav["Open a screen or calculate progress locally"]
    Check --> Review["Review proposed entries"]
    Review -.-> TTS["Optional Bulbul confirmation"]
    Review -->|Yes| Diary
    Review -->|No| Discard["Discard entries"]
    UI --> Groups["Local invitations and mock translations"]
    UI --> Learn["Exercise player and local audio"]
```

### Data and audio

- **Diary** — The [browser store](lib/store.ts) saves preferences and activity logs in `localStorage` under `kadam.v1`. Clearing site data can erase them. There is no cross-device diary sync.
- **Voice** — When enabled, recording audio goes to Saaras and the transcript goes to Sarvam 105B for classification. The app does not save recordings or transcripts in the diary. Spoken confirmations send a sentence describing the proposed entries to Bulbul.
- **Welcome** — The [speaker](components/WelcomeSpeaker.tsx) uses the device clock and selected language. Morning ends at noon and evening starts at 5 pm. The name stays on screen. Automatic playback is opt-in under Settings.
- **Caching** — The [browser loader](lib/welcomeAudio.ts) reuses welcome clips in memory and Cache Storage when available. The server shares pending and successful clips by greeting ID. A cached clip can still play with Sarvam disabled. Confirmation clips stay in memory only for the current review.

## Run locally

Use Node.js 22 or later and npm. From a fresh checkout of this branch, run these commands in the directory containing [package.json](package.json).

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) and follow the [demo walkthrough](#try-the-demo). No environment file is required for the diary.

### Optional server configuration

For a local configuration with paid requests disabled, use these values in an untracked `.env.local` beside `package.json`. Keep credentials out of browser code, screenshots and Git. Never prefix the private key with `NEXT_PUBLIC_`.

```dotenv
SARVAM_API_DISABLED=true
SARVAM_API_KEY=
SARVAM_WELCOME_ENABLED=false
SARVAM_VOICE_ENABLED=false
SARVAM_SPEAK_ENABLED=false
SARVAM_MAYURA_ENABLED=false
```

The [server gate](lib/sarvam/config.ts) requires a private key, the relevant feature flag set to `true` and the global shutdown switch off. Restart the server after changing configuration. Enabled provider requests may consume credits.

| Symptom | What to check |
| --- | --- |
| Greeting unavailable | A fresh greeting requires the welcome flag and server configuration. A disabled welcome route returns 503. If the browser blocks autoplay, use the speaker button. |
| Voice logging returns 503 | `/api/voice` is intentionally disabled under `npm run dev`, even with a key. Use the manual diary or mocked tests. |
| Announcement posting returns 503 | Expected on this branch. The Mayura flag alone cannot enable shared posting. |

The temporary server limits are 15 voice requests and 30 spoken confirmations per UTC day, plus 60 welcome requests per minute. Each server process has its own counters. Restarts reset them, and multiple instances do not share a spending limit.

## Testing

Use a clean checkout without personal credentials. Keep Sarvam disabled and use synthetic profiles and audio. The browser suites require installed Chrome.

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Check TypeScript types. |
| `npm test` | Run Vitest tests for diary rules, plant growth, voice handling, announcements and narration. |
| `npm run build` | Create a production build. |
| `npm run test:e2e` | Build and run Playwright browser journeys using the default test configuration. |

For focused browser checks, run `npm run build` first. These configurations start the existing build on separate local ports.

```sh
npm run test:e2e -- --config=playwright.phase2.config.ts
npm run test:e2e -- --config=playwright.phase3.config.ts
npm run test:e2e -- --config=playwright.phase4.config.ts
```

The [voice tests](tests/e2e/voice-assistant.spec.ts) simulate microphone input and provider responses. The [announcement tests](tests/e2e/announcements.spec.ts) use demo memberships. The [narration tests](tests/e2e/exercise-narration.spec.ts) use local test tones. Full browser verification of announcements and narration is still pending.

## Remaining work

- Resolve the localhost welcome error and verify playback, microphone handling and silence detection on Android phones.
- Review Hindi and Kannada wording with native speakers and test the core diary with older adults.
- Connect Groups to authenticated membership, shared storage and persistent quotas before enabling announcement translation.
- Obtain approved exercise scripts, drawings and language reviews before generating narration. The [demo catalog](lib/exercise/catalog.ts) is not medical guidance.

Icons include Lucide React and shapes from Google's Material Symbols (Apache License 2.0).
