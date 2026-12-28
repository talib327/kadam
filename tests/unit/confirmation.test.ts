import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ACK_KEYS,
  buildConfirmationText,
  buildNavigationAckText,
  validateSpeakRequest,
} from "../../lib/voice/confirmation";
import { SUPPORTED_LANGS } from "../../lib/i18n/languages";
import {
  clearNavigationAckCache,
  fetchConfirmationAudio,
  fetchNavigationAckAudio,
  pendingSpeakCount,
} from "../../lib/voice/speakClient";

function makeSyntheticWav(dataBytes = 128): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buf);
  const write = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  write(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true);
  view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, dataBytes, true);
  return new Uint8Array(buf);
}

describe("buildConfirmationText", () => {
  it("generates English single, plural, multi-activity, missing duration, yesterday and mixed-date sentences", () => {
    expect(
      buildConfirmationText("en", [{ activity: "walk", day: "today", minutes: 30 }]),
    ).toBe("You walked for 30 minutes today. Is that correct?");

    expect(
      buildConfirmationText("en", [{ activity: "walk", day: "today", minutes: 1 }]),
    ).toBe("You walked for 1 minute today. Is that correct?");

    expect(
      buildConfirmationText("en", [
        { activity: "walk", day: "today", minutes: 30 },
        { activity: "badminton", day: "today", minutes: null },
      ]),
    ).toBe("You walked for 30 minutes and played badminton today. Is that correct?");

    expect(
      buildConfirmationText("en", [{ activity: "walk", day: "yesterday", minutes: null }]),
    ).toBe("You walked yesterday. Is that correct?");

    expect(
      buildConfirmationText("en", [
        { activity: "walk", day: "today", minutes: 20 },
        { activity: "yoga", day: "yesterday", minutes: 15 },
      ]),
    ).toBe("You walked for 20 minutes today. You did yoga for 15 minutes yesterday. Is that correct?");
  });

  it("generates Hindi confirmation sentences without inventing missing durations", () => {
    const single = buildConfirmationText("hi", [{ activity: "walk", day: "today", minutes: 30 }]);
    expect(single).toContain("आज");
    expect(single).toContain("30 मिनट");
    expect(single).toContain("टहले");
    expect(single).toContain("क्या यह सही है?");

    const missing = buildConfirmationText("hi", [{ activity: "walk", day: "yesterday", minutes: null }]);
    expect(missing).toContain("कल");
    expect(missing).not.toContain("मिनट");
    expect(missing).not.toContain("0");
  });

  it("generates Kannada confirmation sentences without inventing missing durations", () => {
    const single = buildConfirmationText("kn", [{ activity: "yoga", day: "today", minutes: 20 }]);
    expect(single).toContain("ಇಂದು");
    expect(single).toContain("20 ನಿಮಿಷ");
    expect(single).toContain("ಯೋಗ");
    expect(single).toContain("ಇದು ಸರಿಯೇ?");

    const missing = buildConfirmationText("kn", [{ activity: "walk", day: "yesterday", minutes: null }]);
    expect(missing).toContain("ನಿನ್ನೆ");
    expect(missing).not.toContain("ನಿಮಿಷ");
    expect(missing).not.toContain("0");
  });
});

describe("validateSpeakRequest", () => {
  it("accepts a valid structured payload", () => {
    const res = validateSpeakRequest({
      type: "activity_confirmation",
      lang: "en",
      entries: [{ activity: "walk", day: "today", minutes: 30 }],
    });
    expect(res.ok).toBe(true);
  });

  it("rejects arbitrary text, unsupported lang, invalid activity, invalid duration, extra fields, and oversized lists", () => {
    const badPayloads = [
      { type: "activity_confirmation", lang: "en", text: "Say anything!", entries: [{ activity: "walk", day: "today", minutes: 10 }] },
      { type: "arbitrary", lang: "en", entries: [{ activity: "walk", day: "today", minutes: 10 }] },
      { type: "activity_confirmation", lang: "fr", entries: [{ activity: "walk", day: "today", minutes: 10 }] },
      { type: "activity_confirmation", lang: "en", entries: [{ activity: "swimming", day: "today", minutes: 10 }] },
      { type: "activity_confirmation", lang: "en", entries: [{ activity: "walk", day: "tomorrow", minutes: 10 }] },
      { type: "activity_confirmation", lang: "en", entries: [{ activity: "walk", day: "today", minutes: 0 }] },
      { type: "activity_confirmation", lang: "en", entries: [{ activity: "walk", day: "today", minutes: 500 }] },
      { type: "activity_confirmation", lang: "en", entries: [{ activity: "walk", day: "today", minutes: "10" }] },
      { type: "activity_confirmation", lang: "en", entries: [{ activity: "walk", day: "today", minutes: 10, note: "injected" }] },
      { type: "activity_confirmation", lang: "en", entries: [] },
      {
        type: "activity_confirmation",
        lang: "en",
        entries: Array.from({ length: 6 }, () => ({ activity: "walk", day: "today", minutes: 5 })),
      },
    ];
    for (const payload of badPayloads) {
      expect(validateSpeakRequest(payload).ok).toBe(false);
    }
  });
});

describe("fetchConfirmationAudio deduplication & validation", () => {
  const mockFetch = vi.fn();
  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetch.mockReset());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("deduplicates identical in-flight synthesis requests and cleans up after settling", async () => {
    const wav = makeSyntheticWav();
    mockFetch.mockImplementation(async (url: string) => {
      if (url !== "/api/speak") throw new Error(`Blocked external URL: ${url}`);
      return new Response(wav, {
        status: 200,
        headers: { "Content-Type": "audio/wav" },
      });
    });
    const req = {
      type: "activity_confirmation" as const,
      lang: "en" as const,
      entries: [{ activity: "walk" as const, day: "today" as const, minutes: 20 }],
    };
    const [a, b] = await Promise.all([fetchConfirmationAudio(req), fetchConfirmationAudio(req)]);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(a.size).toBe(wav.byteLength);
    expect(b.size).toBe(wav.byteLength);
    expect(pendingSpeakCount()).toBe(0);
  });

  it("rejects non-WAV or undersized responses", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response("not wav", { status: 200, headers: { "Content-Type": "text/plain" } }),
    );
    await expect(
      fetchConfirmationAudio({
        type: "activity_confirmation",
        lang: "en",
        entries: [{ activity: "walk", day: "today", minutes: 10 }],
      }),
    ).rejects.toThrow();

    mockFetch.mockResolvedValueOnce(
      new Response(new Uint8Array(10), { status: 200, headers: { "Content-Type": "audio/wav" } }),
    );
    await expect(
      fetchConfirmationAudio({
        type: "activity_confirmation",
        lang: "en",
        entries: [{ activity: "walk", day: "today", minutes: 10 }],
      }),
    ).rejects.toThrow();
  });

  it("validates and caches allowlisted navigation acknowledgements across all 11 languages", async () => {
    clearNavigationAckCache();
    for (const lang of SUPPORTED_LANGS) {
      for (const ack of ACK_KEYS) {
        expect(validateSpeakRequest({ type: "navigation_ack", lang, ack }).ok).toBe(true);
        expect(buildNavigationAckText(lang, ack).trim().length).toBeGreaterThan(0);
      }
    }
    expect(validateSpeakRequest({ type: "navigation_ack", lang: "en", ack: "arbitrary" }).ok).toBe(false);
    expect(validateSpeakRequest({ type: "navigation_ack", lang: "en", ack: "opening_home", text: "hack" }).ok).toBe(false);

    const wav = makeSyntheticWav();
    mockFetch.mockImplementation(async () => new Response(wav, { status: 200, headers: { "Content-Type": "audio/wav" } }));
    const a = await fetchNavigationAckAudio({ type: "navigation_ack", lang: "en", ack: "opening_home" });
    const b = await fetchNavigationAckAudio({ type: "navigation_ack", lang: "en", ack: "opening_home" });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(a.size).toBe(wav.byteLength);
    expect(b.size).toBe(wav.byteLength);
  });
});
