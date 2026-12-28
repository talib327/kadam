import { execFileSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getSarvamDocAiLocale, getSarvamDubbingLocale } from "@/lib/i18n/capabilities";
import { SUPPORTED_LANGS } from "@/lib/i18n/languages";
import { TUTORIAL_IDS, TUTORIAL_MEDIA_MANIFEST } from "@/lib/tutorials/catalog";
import { TUTORIAL_MESSAGES } from "@/messages/tutorials";

describe("Phase 8C — Content Studio tutorials & offline dry-run workflow", () => {
  it("provides all 7 tutorial topics across all 11 Kadam languages", () => {
    expect(TUTORIAL_IDS).toHaveLength(7);
    for (const lang of SUPPORTED_LANGS) {
      const bundle = TUTORIAL_MESSAGES[lang];
      expect(bundle.heading.trim().length).toBeGreaterThan(0);
      expect(bundle.openBtn.trim().length).toBeGreaterThan(0);
      for (const id of TUTORIAL_IDS) {
        const topic = bundle.topics[id];
        expect(topic.title.trim().length).toBeGreaterThan(0);
        expect(topic.body.trim().length).toBeGreaterThan(0);
        expect(topic.transcript.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("contains zero fabricated media asset URLs in TUTORIAL_MEDIA_MANIFEST", () => {
    for (const entry of TUTORIAL_MEDIA_MANIFEST) {
      expect(entry.audioUrl).toBeNull();
      expect(entry.videoUrl).toBeNull();
      expect(entry.captionsUrl).toBeNull();
      expect(entry.status).toBe("text_only");
    }
  });

  it("maps Odia distinctly: od-IN for Document AI, or-IN for Dubbing", () => {
    expect(getSarvamDocAiLocale("or")).toBe("od-IN");
    expect(getSarvamDubbingLocale("or")).toBe("or-IN");
  });

  it("runs prepare-dubbing-dryrun.mjs strictly offline with voice cloning disabled", () => {
    const scriptPath = path.resolve(process.cwd(), "scripts/prepare-dubbing-dryrun.mjs");
    const stdout = execFileSync(process.execPath, [scriptPath], { encoding: "utf8" });
    const parsed = JSON.parse(stdout) as {
      mode: string;
      networkRequests: number;
      voiceCloningEnabled: boolean;
      plannedJobs: Array<{ payloadPreview: { target_langs: string[]; voice_cloning: boolean } }>;
    };
    expect(parsed.mode).toBe("dry_run_only");
    expect(parsed.networkRequests).toBe(0);
    expect(parsed.voiceCloningEnabled).toBe(false);
    expect(parsed.plannedJobs).toHaveLength(7);
    expect(parsed.plannedJobs[0].payloadPreview.voice_cloning).toBe(false);
    expect(parsed.plannedJobs[0].payloadPreview.target_langs).toContain("or-IN");
    expect(parsed.plannedJobs[0].payloadPreview.target_langs).not.toContain("od-IN");
  });
});
