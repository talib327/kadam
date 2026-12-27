import { defineConfig } from "@playwright/test";

/**
 * Isolated zero-credit Playwright config for Phase 5A (Bengali & i18n registry).
 * Runs against a sanitized environment on dedicated port 3218 with every Sarvam flag disabled.
 */
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: ["phase5a-bengali.spec.ts"],
  fullyParallel: true,
  use: {
    baseURL: "http://127.0.0.1:3218",
    channel: "chrome",
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next start -p 3218 -H 127.0.0.1",
    port: 3218,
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
