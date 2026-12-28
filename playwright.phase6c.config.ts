import path from "node:path";
import { defineConfig } from "@playwright/test";

const blocker = path.resolve(__dirname, "tests/e2e/block-outbound.cjs");

/**
 * Isolated zero-credit Playwright config for Phase 6C (Conversational Kadam Saathi).
 * Dedicated port 3224, reuseExistingServer: false, shadowed SARVAM_* env vars,
 * and server-side HTTP/HTTPS/TCP/TLS/fetch/WebSocket outbound blocker.
 */
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: ["phase6c-conversation.spec.ts"],
  fullyParallel: true,
  use: {
    baseURL: "http://127.0.0.1:3224",
    channel: "chrome",
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next start -p 3224 -H 127.0.0.1",
    port: 3224,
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
