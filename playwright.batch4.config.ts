import path from "node:path";
import { defineConfig } from "@playwright/test";

const blocker = path.resolve(__dirname, "tests/e2e/block-outbound.cjs");

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: ["batch4-features.spec.ts"],
  fullyParallel: true,
  use: {
    baseURL: "http://127.0.0.1:3234",
    channel: "chrome",
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next start -p 3234 -H 127.0.0.1",
    port: 3234,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      SARVAM_API_KEY: "",
      SARVAM_API_DISABLED: "true",
      SARVAM_WELCOME_ENABLED: "false",
      SARVAM_VOICE_ENABLED: "false",
      SARVAM_SPEAK_ENABLED: "false",
      SARVAM_MAYURA_ENABLED: "false",
      SARVAM_DICTATE_ENABLED: "false",
      SARVAM_COMMUNITY_TRANSLATE_ENABLED: "false",
      SARVAM_READ_ALOUD_ENABLED: "false",
      SARVAM_DOCUMENT_AI_ENABLED: "false",
      SARVAM_PRISM_ENABLED: "false",
      NODE_ENV: "production",
      NODE_OPTIONS: `--require ${blocker}`,
    },
  },
});
