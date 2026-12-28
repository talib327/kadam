import path from "node:path";
import { defineConfig } from "@playwright/test";

const blocker = path.resolve(__dirname, "tests/e2e/block-outbound.cjs");

/**
 * Isolated zero-credit Playwright config for Phase 6B (Voice-Controlled Exercise Companion).
 * - Dedicated port 3222, reuseExistingServer: false.
 * - Explicitly shadows all Sarvam env flags and blocks outbound server connections.
 */
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: ["phase6b-exercise-voice.spec.ts"],
  fullyParallel: true,
  use: {
    baseURL: "http://127.0.0.1:3222",
    channel: "chrome",
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next start -p 3222 -H 127.0.0.1",
    port: 3222,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      SARVAM_API_KEY: "",
      SARVAM_API_DISABLED: "true",
      SARVAM_WELCOME_ENABLED: "false",
      SARVAM_VOICE_ENABLED: "false",
      SARVAM_SPEAK_ENABLED: "false",
      SARVAM_MAYURA_ENABLED: "false",
      NODE_ENV: "production",
      NODE_OPTIONS: `--require ${blocker}`,
    },
  },
});
