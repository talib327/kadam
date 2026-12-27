import { defineConfig } from "@playwright/test";

/**
 * Isolated zero-credit Playwright config for Phase 5B & 5C (11 languages).
 * Runs against a sanitized environment on dedicated port 3219 with every Sarvam flag disabled.
 */
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: ["phase5bc-multilingual.spec.ts"],
  fullyParallel: true,
  use: {
    baseURL: "http://127.0.0.1:3219",
    channel: "chrome",
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next start -p 3219 -H 127.0.0.1",
    port: 3219,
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
