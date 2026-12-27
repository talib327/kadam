import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { greetingId } from "../../lib/welcome";
import { welcomeAudio } from "../../lib/welcomeAudio";

const request = (id: string, body?: string) =>
  new Request("http://localhost/api/welcome?id=" + id, {
    method: "POST",
    body,
    headers: { "sec-fetch-site": "same-origin" },
  });

const upstream = vi.fn();
beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("SARVAM_API_KEY", "fake");
  vi.stubEnv("SARVAM_WELCOME_ENABLED", "true");
  vi.stubGlobal("fetch", upstream.mockReset());
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("uses local time across all boundaries", () => {
  expect([0, 11, 12, 16, 17, 23].map(hour =>
    greetingId("kn", new Date(2026, 1, 2, hour))
  )).toEqual(["kn-morning", "kn-morning", "kn-afternoon", "kn-afternoon", "kn-evening", "kn-evening"]);
});

it("rejects arbitrary inputs and fails closed without credentials", async () => {
  const { POST } = await import("../../app/api/welcome/route");
  for (const id of ["", "hello", "constructor", "hi-morning&text=test", "en-morning&id=en-evening"]) {
    expect((await POST(request(id))).status).toBe(400);
  }
  expect((await POST(request("hi-morning", "hello"))).status).toBe(400);
  vi.stubEnv("SARVAM_API_KEY", "");
  const missingKeyRes = await POST(request("hi-morning"));
  expect(missingKeyRes.status).toBe(503);
  expect(missingKeyRes.headers.get("X-Kadam-Reason")).toBe("missing_key");
  const empty = new Request("http://localhost/api/welcome?id=en-morning", {
    method: "POST",
    body: new Blob([]),
    headers: { "sec-fetch-site": "same-origin" },
  });
  expect((await POST(empty)).status).toBe(503);
  vi.stubEnv("SARVAM_API_KEY", "fake");
  vi.stubEnv("SARVAM_WELCOME_ENABLED", "false");
  const disabledRes = await POST(request("hi-morning"));
  expect(disabledRes.status).toBe(503);
  expect(disabledRes.headers.get("X-Kadam-Reason")).toBe("feature_disabled");
  vi.stubEnv("SARVAM_WELCOME_ENABLED", "true");
  vi.stubEnv("SARVAM_API_DISABLED", "true");
  const killRes = await POST(request("hi-morning"));
  expect(killRes.status).toBe(503);
  expect(killRes.headers.get("X-Kadam-Reason")).toBe("kill_switch");
  expect(upstream).not.toHaveBeenCalled();
});

it.each([
  ["en", "en-IN"],
  ["hi", "hi-IN"],
  ["kn", "kn-IN"],
  ["bn", "bn-IN"],
  ["ta", "ta-IN"],
  ["te", "te-IN"],
  ["mr", "mr-IN"],
  ["gu", "gu-IN"],
  ["ml", "ml-IN"],
  ["pa", "pa-IN"],
  // Odia uses od-IN on Sarvam REST Bulbul v3 while browser/app locale stays or / or-IN.
  ["or", "od-IN"],
])("uses the Bulbul contract once per %s greeting (%s)", async (lang, expectedLocale) => {
  const { POST } = await import("../../app/api/welcome/route");
  const wav = Buffer.from("RIFF0000WAVE" + "0".repeat(50));
  upstream.mockImplementation(() => Response.json({ audios: [wav.toString("base64")] }));
  for (const period of ["morning", "afternoon", "evening"]) {
    const run = () => POST(request(lang + "-" + period));
    const [a, b] = await Promise.all([run(), run()]);
    expect(a.headers.get("Content-Type")).toBe("audio/wav");
    expect(Buffer.from(await b.arrayBuffer())).toEqual(wav);
    const [url, options] = upstream.mock.lastCall!;
    expect(url).toBe("https://api.sarvam.ai/text-to-speech");
    expect(options.headers["api-subscription-key"]).toBe("fake");
    expect(JSON.parse(options.body)).toMatchObject({
      language_code: expectedLocale, model: "bulbul:v3", speaker: "shubh", text: expect.any(String),
    });
  }
  expect(upstream).toHaveBeenCalledTimes(3);
});

it("drops failed requests and limits retries", async () => {
  const { POST } = await import("../../app/api/welcome/route");
  upstream.mockRejectedValue(new Error("private"));
  for (let i = 0; i < 60; i++) {
    const response = await POST(request("kn-evening"));
    expect(response.status).toBe(502);
    expect(await response.text()).toBe("");
  }
  expect((await POST(request("kn-evening"))).status).toBe(429);
  expect(upstream).toHaveBeenCalledTimes(60);
});

it("shares pending browser requests even without Cache Storage", async () => {
  vi.stubGlobal("caches", undefined);
  upstream.mockResolvedValue(new Response("mock", { headers: { "Content-Type": "audio/wav" } }));
  await Promise.all([welcomeAudio("hi-evening"), welcomeAudio("hi-evening")]);
  expect(upstream).toHaveBeenCalledTimes(1);
});
