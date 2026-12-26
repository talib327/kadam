# Kadam

**Move a little, your way, every week.**

Kadam is a free activity diary for moms and pops in India's villages and small towns. It is for people who walk, do yoga or play badminton, and find gyms unfamiliar.

Built for the Sarvam Year-End Hackathon, December 2026.

## Current features and contributions

Kadam supports Hindi, Kannada and English. It saves preferences and activity logs in the current browser. The diary, streaks and plant work without a Sarvam key.

### Daily activity streaks and virtual plant

Log an activity with one tap, undo it or add an entry for yesterday. The [daily streak](lib/dailyStreak.ts) counts consecutive active dates in Indian Standard Time. A streak that ended yesterday stays active until today ends. The weekly view shows individual days, and Progress shows the longest streak, total active days and active days this month.

The [virtual plant](lib/garden/growth.ts) beside the streak grows through eight stages, from a seed to a mature tree at 100 active days. Each date counts once, even if you log several activities. A missed day can break a streak, but the plant keeps its growth. You can name it in Settings.

### Community invitations and exercise companion

| Feature | What works today | What is simulated |
| --- | --- | --- |
| Community invitations | Browse by locality, create, edit or cancel an invitation, join or leave an activity, and copy or share invitation text where supported. | The [community repository](lib/community/mockRepository.ts) uses demo listings and local browser storage. Sharing text does not synchronize attendance across devices. |
| Exercise companion | Filter the library, open a session, follow illustrated steps and use playback controls. | The [catalog](lib/exercise/catalog.ts) contains demo prompts. [Narration and voice commands](lib/exercise/voice.ts) are simulated. Demo sessions do not add activity logs. |

### Multilingual voice welcome

The speaker beside the home greeting plays a short welcome in the selected language. To hear it on entry, turn on **Settings → Play a voice greeting when Kadam opens** and save. Automatic playback is off by default. Kadam tries once on a visible page load. If the browser blocks playback, tap the speaker.

The welcome uses **Sarvam Bulbul text-to-speech**. It is the only live speech integration. The app chooses one of nine fixed sentences without an LLM. The spoken greeting is generic so people can reuse the same audio. The personalized name stays on screen.

| Device local time | Hindi | Kannada | English |
| --- | --- | --- | --- |
| Midnight to before noon | `hi-morning` | `kn-morning` | `en-morning` |
| Noon to before 5 pm | `hi-afternoon` | `kn-afternoon` | `en-afternoon` |
| 5 pm to before midnight | `hi-evening` | `kn-evening` | `en-evening` |

## Run locally

Use Node.js 22 or later. From the directory containing `package.json`, run the following commands.

```sh
npm install
npm run dev
```

Open [Kadam on localhost](http://localhost:3000/). Finish setup and choose a language.

### Configure optional speech

1. Create or edit `.env.local` beside `package.json`. Replace the placeholder locally with your Sarvam subscription key.

   ```dotenv
   SARVAM_API_KEY=your_sarvam_api_key_here
   ```

2. Keep the key server-side. Never prefix it with `NEXT_PUBLIC_`. The repository ignores `.env*`. Run `git check-ignore .env.local` to confirm the rule applies.
3. Restart the development server after changing the file. Leave the key empty to disable new synthesis. Previously cached browser audio can still play.

An uncached greeting can use [Sarvam credits](https://www.sarvam.ai/api-pricing), even if the browser later blocks playback. For a live check, get approval first. Tap the speaker and look for a successful WAV response in the browser's Network panel. Reload and replay the same greeting. With Cache Storage available, the second playback needs no network request.

## How the welcome works

1. [WelcomeSpeaker](components/WelcomeSpeaker.tsx) selects a [greeting ID](lib/welcome.ts) from the app language and the device clock. It avoids replaying the welcome when returning from another screen.
2. The [browser audio loader](lib/welcomeAudio.ts) shares pending requests and keeps successful clips in memory. It also saves clips by ID in the Cache API under `kadam-welcome-v1` on localhost or HTTPS. If storage is unavailable, the in-memory cache lasts until reload.
3. On a browser cache miss, the client sends a bodyless request such as `POST /api/welcome?id=en-afternoon`. The [Next.js route](app/api/welcome/route.ts) accepts only the nine IDs above. It rejects arbitrary text and extra parameters. Each server process limits requests to 60 per minute and shares pending and successful clips across callers. A restart or another instance can require fresh synthesis.
4. On a server cache miss, the route reads `process.env.SARVAM_API_KEY` and calls the [Sarvam speech endpoint](https://docs.sarvam.ai/api-reference/text-to-speech/convert) at `POST https://api.sarvam.ai/text-to-speech`. It sends the key in the `api-subscription-key` header and uses `bulbul:v3`, speaker `shubh`, and language code `hi-IN`, `kn-IN` or `en-IN`. The text comes from the server's fixed list. Names, activity logs and microphone recordings are never sent.
5. The route decodes the base64 audio, checks the WAV header and returns `audio/wav`. Failed requests can be retried. If speech is unavailable, the diary remains usable.

When changing the sentences or voice, bump the browser cache version in `lib/welcomeAudio.ts` and restart the server to avoid stale clips.

## Automated checks

| Command | Coverage |
| --- | --- |
| `npm test` | Unit tests for activity rules, plant growth, invitations, exercise sessions and mocked speech requests |
| `npm run typecheck` | TypeScript checks |
| `npm run test:e2e` | Browser journeys using installed Chrome, including intercepted welcome requests, caching and blocked autoplay |
| `npm run build` | Production build |

The automated welcome tests use mocks and require no live Sarvam credentials.

## Planned work

Shared community data, reviewed exercise instructions, local creator videos, microphone-based activity logging, full-screen narration and translated group announcements remain future work.

Hindi and Kannada wording is a draft until native speakers review it.

Icons are from Google's Material Symbols (Apache License 2.0).
