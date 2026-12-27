![Kadam. Little steps add up. Sarvam Year-End Hackathon](docs/readme/kadam.png)

# Kadam

Kadam is an activity diary for older adults in India. A walk to the market counts. So does a game of badminton. Log either in one tap, see your week fill up and grow a virtual plant along the way.

**11 interface languages** · **8 plant stages** · **No API key needed for the diary**

[Try the walkthrough](#log-your-first-walk) · [Explore the app](#explore-the-app) · [Run locally](#run-locally)

## Log your first walk

Choose English, Hindi, Kannada, Bengali, Tamil, Telugu, Marathi, Gujarati, Malayalam, Punjabi or Odia. You can switch languages later without losing your diary.

![Three mobile screens connected by arrows. Choose a language, tap Log beside Walking, then visit My plant.](docs/readme/first-walk.png)

1. **Set up your diary.** Choose a language, enter your first name, select **Walking** and review the safety and privacy notes.
2. **Record a walk.** Go to **Today → My activities → Walking → Log**. To time a new walk, tap **Start** instead.
3. **Watch your plant grow.** Scroll to **More ways to grow → Visit my plant**. Each active day counts once. Rest days never shrink your plant.

The screenshots show Mira’s sample diary. Her seventh active day unlocks the leafy plant.

## Explore the app

![Today shows Mira’s dashboard, Learn offers a seated neck stretch preview, and Groups has a Create invitation button.](docs/readme/explore.png)

| Screen | Try it |
| --- | --- |
| **Today** | Tap **View progress** to check your streak and activity calendar. |
| **Learn** | Search for **Neck stretch** and open the guide. You can pause, repeat or skip ahead. These previews await review and don’t count as workouts. |
| **Groups** | Choose **Create invitation**, pick an activity, time and public meeting place, then review the invitation. Groups use local demo data. |

The diary stays in this browser on this device. Clearing site data removes it.

## Voice help with Sarvam AI

> “आज मैंने आठ मिनट योग किया।”<br>
> “I did eight minutes of yoga today.”

With voice enabled, **Saaras v4** transcribes the recording and **Sarvam 105B** identifies the activity, date and duration. Kadam asks you to confirm before saving. **Bulbul v3** can read back the entry and play welcome messages.

The voice tests use simulated responses. Live speech quality across all 11 languages and native-speaker review remain pending. Group announcements use demo translations. The **Mayura** adapter awaits a shared backend with membership checks.

## Verification

The redesign passed TypeScript checks, a production build, **294 unit tests and 84 browser tests** in an isolated local run. The [language tests](tests/e2e/phase5bc-multilingual.spec.ts) checked switching languages and Home screen overflow at 320, 360, 390 and 430 pixels. The browser tests used desktop Chrome with mobile viewport sizes.

## Run locally

Use Node.js 22 or later and npm. From the project folder, run

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The diary works without an environment file.

<details>
<summary>Developer setup and tests</summary>

Keep API keys on the server. See the [server configuration](lib/sarvam/config.ts) for optional features. Set `SARVAM_API_DISABLED=true` to prevent live requests. Voice logging is disabled in development mode. Enabled live requests may consume credits.

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Check TypeScript |
| `npm test` | Run unit tests |
| `npm run test:e2e` | Build and run browser tests with Chrome |
| `npm run build` | Create a production build |

[Voice handling](lib/voice) · [Server controls](lib/sarvam/config.ts) · [Exercise guides](lib/exercise) · [Announcements](lib/announcements)

</details>

## Team

Kadam is a [team project](https://github.com/neel-in-prod/kadam) for the Sarvam Year-End Hackathon 2026. This [personal fork](https://github.com/talib327/kadam) highlights [Talib Imteyaz’s](https://github.com/talib327) work on [streaks, plant growth, invitations and exercise previews](https://github.com/talib327/kadam/commit/b89a530), [multilingual greetings](https://github.com/talib327/kadam/commit/fc38f73) and the voice assistant.
