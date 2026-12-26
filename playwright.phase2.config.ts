import { defineConfig } from "@playwright/test";

/**
 * Isolated zero-credit Playwright configuration for Phase 1 & Phase 2 voice verification.
 * - Uses a dedicated port (3215) and NEVER reuses an existing server.
 * - Overrides process.env so Next.js cannot read SARVAM_API_KEY from .env.local
 *   (process.env has #1 precedence over .env* files in Next.js).
 * - Explicitly disables both /api/voice and /api/speak server-side.
 */
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: ["voice-assistant.spec.ts", "rooted.spec.ts"],
  fullyParallel: true,
  use: {
    baseURL: "http://127.0.0.1:3215",
    channel: "chrome",
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next start -p 3215 -H 127.0.0.1",
    port: 3215,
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
    },
  },
});
