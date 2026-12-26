/**
 * Build-time guide script & MP3 generator skeleton (TAD §5.6).
 *
 * SAFE BY DEFAULT:
 * - Always runs in --dry-run mode unless explicitly passed --live.
 * - Never sends emotion tags inside spoken `text` to Sarvam Bulbul.
 * - Converts `tone` ("warm" | "calm" | "cheerful" | "serious") into voice settings.
 * - Does NOT invent exercise steps — requires an approved JSON input file.
 *
 * Usage (dry run — zero API calls, zero cost):
 *   node scripts/generate-guides.mjs path/to/approved-guide.json
 */

import fs from "node:fs";

const TONE_SETTINGS = {
  warm: { pace: 0.9, pitch: 0.0, temperature: 0.6 },
  calm: { pace: 0.85, pitch: -0.05, temperature: 0.4 },
  cheerful: { pace: 1.0, pitch: 0.08, temperature: 0.8 },
  serious: { pace: 0.9, pitch: -0.05, temperature: 0.3 },
};

const TAG_RE = /\[[^\]]*\]|<[^>]*>|\{[^}]*\}/;

const args = process.argv.slice(2);
const liveRequested = args.includes("--live");
const inputPath = args.find((a) => !a.startsWith("--"));

if (!inputPath) {
  console.log("Dry-run only. Pass a JSON file with approved English steps and reviewed { tone, text } lines.");
  process.exit(0);
}

const raw = fs.readFileSync(inputPath, "utf8");
const guide = JSON.parse(raw);

if (guide.reviewStatus !== "approved") {
  console.error("Refusing to generate audio: guide.reviewStatus must be 'approved' after yoga teacher review.");
  process.exit(1);
}

for (const line of guide.lines ?? []) {
  const settings = TONE_SETTINGS[line.tone];
  if (!settings) {
    console.error(`Invalid tone "${line.tone}" on line "${line.id}".`);
    process.exit(1);
  }
  for (const lang of ["en", "hi", "kn"]) {
    const text = line.text?.[lang];
    if (typeof text !== "string" || !text.trim()) {
      console.error(`Missing ${lang} text on line "${line.id}".`);
      process.exit(1);
    }
    if (TAG_RE.test(text)) {
      console.error(`Forbidden tag/bracket found in ${lang} text on line "${line.id}". Bulbul reads tags aloud.`);
      process.exit(1);
    }
    console.log(
      `[DRY-RUN] ${lang} ${line.id} -> ${line.audioFile?.[lang]} | model=bulbul:v4-flash | tone=${line.tone} | settings=${JSON.stringify(settings)}`,
    );
  }
}

if (liveRequested) {
  console.error("Live generation is intentionally disabled in this skeleton until team approval and API review.");
  process.exit(1);
}
