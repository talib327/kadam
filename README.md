![Kadam. Little steps add up. Sarvam Year-End Hackathon](docs/readme/kadam.png)

# Kadam

**An activity diary in 11 languages for older adults in Indian villages and small towns.** A walk to the market counts. So does a game of badminton. Kadam makes it easy to record either, see a week of movement and grow a virtual plant one active day at a time.

[Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon) · Resolution — Hit the Gym · [Run locally](#run-locally) · [Sarvam integrations](#sarvam-integrations) · [Credits](#credits)

| Today | Groups | Discussion in Kannada |
|:---:|:---:|:---:|
| ![Mira’s diary with a seven-day streak and weekly goal](docs/readme/today-mobile.png) | ![A sample neighbourhood walking group and its schedule](docs/readme/groups-mobile.png) | ![A Hindi invitation shown in Kannada with the option to view the original](docs/readme/chat-mobile.png) |

Mobile screenshots from a local production build with fictional participants. The Kannada translation uses a prepared example. No live AI or shared database was used.

## Try a walk in one minute

1. **Choose a language.** Set up a diary with a first name and select Walking. The diary works without an account or API keys.
2. **Record movement.** On Today, log a completed walk or start a timer. Choose an optional countdown and time target. Pause or finish when you want. You can undo an entry or add yesterday’s activity.
3. **See progress.** Check the week and visit your plant. Each active date counts once toward eight growth stages. In Settings, choose a daily goal and optionally show the Move Ring on Today.

**Daily encouragement.** The greeting on Today changes as you move. Open the app after a break and you’ll see a welcome back. Reach your daily goal and the greeting celebrates it. Kadam selects from 32 messages in each of 11 languages using your local diary and the time in India. [Message selection](lib/motivation.ts) runs on your device without extra storage or AI requests.

On supported phones, you can enable estimated step counting during a walk. Keep Kadam open. Pace is omitted when the sensor missed part of the walk. Real-device accuracy still needs testing.

**Interface languages** include English, Hindi, Kannada, Bengali, Tamil, Telugu, Marathi, Gujarati, Malayalam, Punjabi and Odia. You can switch without losing the diary. Translation review and live voice verification are still pending across languages.

## Explore the prototype

| Where | What you can try |
|---|---|
| **Groups** | Create an invitation, review a sample poster draft, explore demo groups, request membership and discuss a walk. Demo messages can update between tabs in the same browser. Nearby groups and standings use sample data. |
| **Learn** | Search the Exercise Companion and try the demo controls. Provisional sessions earn no activity credit. Akash’s 21 illustrated guides and 63 narrated videos are restricted to local review and excluded from this public checkout. |
| **Settings** | Read seven short tutorials, adjust text size and choose how progress appears. |

The diary lives in this browser on this device. Clearing site data removes it. The optional community backend keeps personal logs, plant history and sensor data local.

## Sarvam integrations

> “आज मैंने आठ मिनट योग किया।”
> “I did eight minutes of yoga today.”

With voice enabled, Kadam Saathi transcribes the recording, identifies the activity and duration, then asks for confirmation before saving. It can ask a follow-up question when the duration is missing.

| Product | Role in Kadam | Verification |
|---|---|---|
| [Bulbul v3](app/api/welcome/route.ts) | Greetings, [spoken confirmations](app/api/speak/route.ts) and optional message playback | Earlier English greeting returned audio. Current checks use mocks. |
| [Saaras v4](app/api/voice/route.ts) | Transcribes tap-to-talk requests | Mock-tested |
| [Sarvam 105B](app/api/voice/route.ts) | Maps speech to [validated actions](lib/voice/contract.ts) for navigation, timers and logging | Mock-tested |
| [Sarvam Prism](lib/prism/activityClassifier.ts) | Suggests a category for uncertain activity descriptions. Ambiguous results prompt clarification. | Mock-tested, thresholds provisional |
| [Mayura / Sarvam Translate](app/api/community/translate/route.ts) | Translates group messages and caches results by language | Authenticated route implemented. Local demo uses fixtures. |
| [Dictate](app/api/community/dictate/route.ts) | Produces an editable message draft for review before sending | Authenticated route implemented, live use pending |

**Still in development.** Poster scanning uses sample data and the [extraction route](app/api/community/poster-extract/route.ts) returns 503. The dubbing script only prepares a plan. Tutorials are text-based. Multi-turn dialogue uses Kadam’s own [conversation logic](lib/voice/conversation.ts). Dedicated Sarvam Voice Agents and Content Studio generation are pending.

## Architecture

```mermaid
flowchart LR
  UI["Next.js · React · TypeScript"] --> Diary["On-device diary"]
  UI --> Demo["Local group demo"]
  UI -->|optional| DB["Supabase Auth · Postgres · Realtime"]
  UI --> Routes["Next.js route handlers"]
  Routes -->|membership checks| DB
  Routes -->|when enabled| AI["Sarvam APIs"]
```

Groups default to demo mode. The [Supabase repository](lib/community/supabaseConnectRepository.ts) supports a separate connected mode. The [database migrations](supabase/migrations) are unverified on a real database. Anonymous session recovery, row-level access controls and delivery between two phones need testing before a public rollout.

## Run locally

Use Node.js 22 and npm in a fresh checkout. No environment file is required.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Try Today and Groups first. Voice logging is disabled in development. Missing services can return 503 while manual controls remain available.

- **AI controls.** Keep `SARVAM_API_DISABLED=true` for a local demo. Review the [server feature flags](lib/sarvam/config.ts) before enabling any provider. Keep credentials server-side and out of Git. Live usage can consume credits.
- **Community controls.** Leave connected mode unset for the demo. The optional [provider selector](lib/community/connectProvider.ts) uses `NEXT_PUBLIC_KADAM_CONNECT_MODE=supabase` and a project URL and publishable key. Only configure it against a separately tested database. Clearing browser data can also lose access to an anonymous account.

## Verification

| Command | Check |
|---|---|
| `npm run typecheck` | TypeScript |
| `npm test` | Unit tests |
| `npm run build -- --webpack` | Production build |
| `npm run test:e2e` | Default Playwright configuration with Chrome |

The daily encouragement update passed **407 unit tests across 36 files**, a production build and [three browser tests](tests/e2e/motivation.spec.ts) in a credential-free copy. The browser checks covered the noon transition, goal completion and all 11 languages at mobile widths from 320 to 430 pixels.

The earlier development audit reported **42 browser tests** across separate configurations, including mocked connected mode and local media review. Those suites were not rerun for the greeting update. The [media review suite](tests/e2e/batch45-visual-guides.spec.ts) requires private assets. Mock tests cannot establish live provider accuracy or database permissions.

## Credits

Kadam is a [team project](https://github.com/neel-in-prod/kadam). This [personal fork](https://github.com/talib327/kadam) highlights [Talib Imteyaz’s](https://github.com/talib327) work on [streaks, plant growth, invitations and exercise previews](https://github.com/talib327/kadam/commit/b89a530), [multilingual greetings](https://github.com/talib327/kadam/commit/fc38f73), the 11-language interface, Kadam Saathi, community integration and automated tests.

Akash contributed the guided exercise illustrations and narrated videos, and developed the walking, timer and community features adapted into this fork. The guides await language and professional exercise review.
