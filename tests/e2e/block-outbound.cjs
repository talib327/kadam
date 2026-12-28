/**
 * Server-side outbound network blocker loaded via NODE_OPTIONS="--require ..."
 * during isolated zero-credit Playwright E2E tests.
 * Permits loopback traffic only (127.0.0.1, localhost, ::1) and throws immediately
 * on any external TCP, HTTP, HTTPS, TLS, fetch, or WebSocket attempt.
 */
const http = require("node:http");
const https = require("node:https");
const net = require("node:net");
const tls = require("node:tls");

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]", ""]);

function extractHost(input) {
  if (!input) return "";
  if (typeof input === "string") {
    try {
      return new URL(input).hostname;
    } catch {
      return input;
    }
  }
  if (input instanceof URL) return input.hostname;
  return String(input.hostname || input.host || "").split(":")[0];
}

function assertLoopback(host, kind) {
  const clean = String(host || "").toLowerCase();
  if (!LOOPBACK_HOSTS.has(clean)) {
    throw new Error(`[zero-credit-guard] Blocked outbound ${kind} request to "${clean}"`);
  }
}

const origHttpRequest = http.request.bind(http);
http.request = function guardedHttpRequest(urlOrOpts, ...rest) {
  assertLoopback(extractHost(urlOrOpts), "http.request");
  return origHttpRequest(urlOrOpts, ...rest);
};

const origHttpsRequest = https.request.bind(https);
https.request = function guardedHttpsRequest(urlOrOpts, ...rest) {
  assertLoopback(extractHost(urlOrOpts), "https.request");
  return origHttpsRequest(urlOrOpts, ...rest);
};

const origNetConnect = net.connect.bind(net);
net.connect = function guardedNetConnect(...args) {
  const first = args[0];
  if (typeof first === "object" && first !== null && first.host) {
    assertLoopback(first.host, "net.connect");
  } else if (typeof args[1] === "string") {
    assertLoopback(args[1], "net.connect");
  }
  return origNetConnect(...args);
};

const origTlsConnect = tls.connect.bind(tls);
tls.connect = function guardedTlsConnect(...args) {
  const first = args[0];
  if (typeof first === "object" && first !== null && (first.host || first.servername)) {
    assertLoopback(first.host || first.servername, "tls.connect");
  }
  return origTlsConnect(...args);
};

if (typeof globalThis.fetch === "function") {
  const origFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = function guardedFetch(input, init) {
    const raw = typeof input === "string" || input instanceof URL ? String(input) : input?.url;
    assertLoopback(extractHost(raw), "fetch");
    return origFetch(input, init);
  };
}

if (typeof globalThis.WebSocket === "function") {
  const OrigWebSocket = globalThis.WebSocket;
  globalThis.WebSocket = class GuardedWebSocket extends OrigWebSocket {
    constructor(url, protocols) {
      assertLoopback(extractHost(String(url)), "WebSocket");
      super(url, protocols);
    }
  };
}
