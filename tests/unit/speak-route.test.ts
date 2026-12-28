import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function makeSyntheticWav(dataBytes = 128): Buffer {
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write("WAVE", 8, "ascii");
  buf.write("fmt ", 12, "ascii");
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(16000, 24);
  buf.writeUInt32LE(32000, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36, "ascii");
  buf.writeUInt32LE(dataBytes, 40);
  return buf;
}

function speakRequest(body: unknown, origin = "same-origin") {
  return new Request("http://localhost/api/speak", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "sec-fetch-site": origin,
    },
    body: JSON.stringify(body),
  });
}

const VALID_BODY = {
  type: "activity_confirmation",
  lang: "en",
  entries: [{ activity: "walk", day: "today", minutes: 30 }],
};

// Mock fetch strictly allowing only intercepted Sarvam TTS endpoint inside tests.
const upstream = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit): Promise<Response> => {
  throw new Error(`Unexpected unmocked external request blocked: ${String(input)}`);
});

describe("POST /api/speak (mocked transport, zero credits)", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("SARVAM_API_KEY", "fake");
    vi.stubEnv("SARVAM_SPEAK_ENABLED", "true");
    vi.stubGlobal("fetch", upstream.mockReset());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("is disabled by default (503) unless SARVAM_SPEAK_ENABLED === 'true'", async () => {
    const { POST } = await import("../../app/api/speak/route");
    vi.stubEnv("SARVAM_SPEAK_ENABLED", undefined);
    expect((await POST(speakRequest(VALID_BODY))).status).toBe(503);
    vi.stubEnv("SARVAM_SPEAK_ENABLED", "false");
    expect((await POST(speakRequest(VALID_BODY))).status).toBe(503);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("rejects cross-origin, arbitrary text, invalid lang/activity/duration, and oversized bodies", async () => {
    const { POST } = await import("../../app/api/speak/route");
    expect((await POST(speakRequest(VALID_BODY, "cross-site"))).status).toBe(403);
    expect(
      (await POST(speakRequest({ ...VALID_BODY, text: "free text" }))).status,
    ).toBe(400);
    expect((await POST(speakRequest({ ...VALID_BODY, lang: "de" }))).status).toBe(400);
    expect(
      (await POST(speakRequest({ ...VALID_BODY, entries: [{ activity: "jump", day: "today", minutes: 5 }] }))).status,
    ).toBe(400);
    expect(
      (await POST(speakRequest({ ...VALID_BODY, entries: [{ activity: "walk", day: "today", minutes: 999 }] }))).status,
    ).toBe(400);
    expect(
      (await POST(speakRequest({ ...VALID_BODY, pad: "x".repeat(5000) }))).status,
    ).toBe(413);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("returns valid synthetic WAV with no-store header using bulbul:v3 and server-built text", async () => {
    const { POST } = await import("../../app/api/speak/route");
    const wav = makeSyntheticWav();
    upstream.mockResolvedValueOnce(Response.json({ audios: [wav.toString("base64")] }));

    const res = await POST(speakRequest(VALID_BODY));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("audio/wav");
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
    expect(Buffer.from(await res.arrayBuffer())).toEqual(wav);

    expect(upstream).toHaveBeenCalledTimes(1);
    const [url, options] = upstream.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.sarvam.ai/text-to-speech");
    expect(options.redirect).toBe("error");
    expect(JSON.parse(String(options.body))).toEqual({
      model: "bulbul:v3",
      speaker: "shubh",
      language_code: "en-IN",
      text: "You walked for 30 minutes today. Is that correct?",
      output_audio_codec: "wav",
    });
  });

  it("returns 502 on timeout, non-OK upstream, or invalid WAV header without retrying", async () => {
    const { POST } = await import("../../app/api/speak/route");

    upstream.mockRejectedValueOnce(new DOMException("Timed out", "TimeoutError"));
    expect((await POST(speakRequest(VALID_BODY))).status).toBe(502);

    upstream.mockResolvedValueOnce(
      Response.json({ audios: [Buffer.from("not-a-wav-file-at-all-not-a-wav-file-at-all-123456").toString("base64")] }),
    );
    expect((await POST(speakRequest(VALID_BODY))).status).toBe(502);

    expect(upstream).toHaveBeenCalledTimes(2);
  });

  it("serves allowlisted navigation_ack with od-IN for Odia while rejecting arbitrary acks", async () => {
    const { POST } = await import("../../app/api/speak/route");
    const wav = makeSyntheticWav();
    upstream.mockResolvedValueOnce(Response.json({ audios: [wav.toString("base64")] }));

    const bad = await POST(speakRequest({ type: "navigation_ack", lang: "en", ack: "open_url", text: "nope" }));
    expect(bad.status).toBe(400);

    const res = await POST(speakRequest({ type: "navigation_ack", lang: "or", ack: "opening_groups" }));
    expect(res.status).toBe(200);
    const [, options] = upstream.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(options.body))).toMatchObject({
      model: "bulbul:v3",
      speaker: "shubh",
      language_code: "od-IN",
      output_audio_codec: "wav",
    });
    expect(upstream).toHaveBeenCalledTimes(1);
  });

  it("enforces conservative 30 requests/UTC day safeguard", async () => {
    const { POST } = await import("../../app/api/speak/route");
    const wav = makeSyntheticWav();
    upstream.mockImplementation(async () => Response.json({ audios: [wav.toString("base64")] }));

    for (let i = 0; i < 30; i++) {
      expect((await POST(speakRequest(VALID_BODY))).status).toBe(200);
    }
    expect((await POST(speakRequest(VALID_BODY))).status).toBe(429);
    expect(upstream).toHaveBeenCalledTimes(30);
  });
});
