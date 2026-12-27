import { describe, expect, it } from "vitest";
import { PROVISIONAL_GUIDES } from "@/lib/exercise/guides";
import {
  getCappedMinutes,
  getElapsedSeconds,
  pauseGuideTimer,
  resumeGuideTimer,
  setGuideTimerLine,
  startGuideTimer,
} from "@/lib/exercise/timer";
import { containsEmotionTag, GUIDE_TONES, toneToBulbulSettings } from "@/lib/exercise/tone";
import { validateGuideScript } from "@/lib/exercise/validator";

describe("Bulbul tone-to-settings mapper (TAD §5.6)", () => {
  it("maps every allowed tone to valid voice settings", () => {
    expect(GUIDE_TONES).toEqual(["warm", "calm", "cheerful", "serious"]);
    expect(toneToBulbulSettings("warm")).toEqual({ pace: 0.9, pitch: 0, temperature: 0.6 });
    expect(toneToBulbulSettings("calm")).toEqual({ pace: 0.85, pitch: -0.05, temperature: 0.4 });
    expect(toneToBulbulSettings("cheerful")).toEqual({ pace: 1.0, pitch: 0.08, temperature: 0.8 });
    expect(toneToBulbulSettings("serious")).toEqual({ pace: 0.9, pitch: -0.05, temperature: 0.3 });
  });

  it("detects forbidden emotion/SSML tags in spoken text", () => {
    expect(containsEmotionTag("[calm] Breathe slowly")).toBe(true);
    expect(containsEmotionTag("<happy> Well done!")).toBe(true);
    expect(containsEmotionTag("{warm} Welcome")).toBe(true);
    expect(containsEmotionTag("Stop if you feel pain or dizziness.")).toBe(false);
  });
});

describe("automated guide script validator (TAD §5.6)", () => {
  const source = [
    "Slowly tilt your right ear towards your right shoulder.",
    "Hold gently, then return to the centre.",
  ];

  it("accepts clean, matched English, Hindi, and Kannada scripts", () => {
    expect(
      validateGuideScript(
        source,
        [
          { tone: "calm", text: source[0] },
          { tone: "calm", text: source[1] },
        ],
        "en",
      ).valid,
    ).toBe(true);

    expect(
      validateGuideScript(
        source,
        [
          { tone: "calm", text: "धीरे से अपने दाएँ कान को दाएँ कंधे की ओर झुकाएँ।" },
          { tone: "calm", text: "हल्के से रुकें और बीच में वापस आएँ।" },
        ],
        "hi",
      ).valid,
    ).toBe(true);

    expect(
      validateGuideScript(
        source,
        [
          { tone: "calm", text: "ನಿಧಾನವಾಗಿ ನಿಮ್ಮ ಬಲ ಕಿವಿಯನ್ನು ಬಲ ಭುಜದ ಕಡೆಗೆ ಬಾಗಿಸಿ." },
          { tone: "calm", text: "ಸೌಮ್ಯವಾಗಿ ನಿಂತು ಮಧ್ಯಕ್ಕೆ ಹಿಂತಿರುಗಿ." },
        ],
        "kn",
      ).valid,
    ).toBe(true);
  });

  it("catches line count mismatch, invalid tones, tags, wrong script, left/right swap, and changed English words", () => {
    const mismatch = validateGuideScript(source, [{ tone: "calm", text: source[0] }], "en");
    expect(mismatch.valid).toBe(false);
    expect(mismatch.issues.some((i) => i.code === "LINE_COUNT_MISMATCH")).toBe(true);

    const tagged = validateGuideScript(
      source,
      [
        { tone: "shout", text: "[calm] " + source[0] },
        { tone: "calm", text: "Changed English line." },
      ],
      "en",
    );
    expect(tagged.issues.some((i) => i.code === "INVALID_TONE")).toBe(true);
    expect(tagged.issues.some((i) => i.code === "TAG_IN_TEXT")).toBe(true);
    expect(tagged.issues.some((i) => i.code === "ENGLISH_WORD_CHANGED")).toBe(true);

    const wrongScript = validateGuideScript(
      source,
      [
        { tone: "calm", text: source[0] },
        { tone: "calm", text: source[1] },
      ],
      "hi",
    );
    expect(wrongScript.issues.some((i) => i.code === "WRONG_SCRIPT")).toBe(true);

    const wrongDirection = validateGuideScript(
      ["Raise your right hand."],
      [{ tone: "calm", text: "अपना बायाँ हाथ उठाएँ।" }],
      "hi",
    );
    expect(wrongDirection.issues.some((i) => i.code === "DIRECTION_MISMATCH")).toBe(true);
  });
});

describe("provisional 5 guided moves (PRD §7.7)", () => {
  it("contains exactly 5 unapproved demo moves with safety line first and zero embedded tags", () => {
    expect(PROVISIONAL_GUIDES).toHaveLength(5);
    for (const move of PROVISIONAL_GUIDES) {
      expect(move.reviewStatus).toBe("demo");
      expect(move.lines.length).toBeGreaterThanOrEqual(2);
      expect(move.lines[0].isSafetyLine).toBe(true);
      expect(move.lines[0].tone).toBe("serious");
      for (const line of move.lines) {
        for (const lang of ["en", "hi", "kn"] as const) {
          expect(containsEmotionTag(line.text[lang])).toBe(false);
          expect(line.audioFile[lang]?.endsWith(".mp3")).toBe(true);
        }
      }
    }
  });
});

describe("reload-safe pausable guide timer (TAD §4 & §5.6)", () => {
  it("excludes paused duration from elapsed time and caps minutes between 1 and 180", () => {
    let t = startGuideTimer("guide-neck-stretch", 1000);
    expect(getElapsedSeconds(t, 31_000)).toBe(30);

    t = pauseGuideTimer(t, 31_000);
    // 2 minutes pass while paused -> elapsed stays 30s.
    expect(getElapsedSeconds(t, 151_000)).toBe(30);

    t = resumeGuideTimer(t, 151_000);
    t = setGuideTimerLine(t, 1);
    expect(t.lineIndex).toBe(1);
    expect(getElapsedSeconds(t, 181_000)).toBe(60);
    expect(getCappedMinutes(t, 181_000)).toBe(1);

    // Forgotten timer running for 6 hours caps at 180 minutes (3 hours).
    expect(getCappedMinutes(t, 1000 + 6 * 60 * 60 * 1000)).toBe(180);

    // Very short finish still counts as at least 1 minute.
    expect(getCappedMinutes(startGuideTimer("g", 1000), 6000)).toBe(1);
  });
});
