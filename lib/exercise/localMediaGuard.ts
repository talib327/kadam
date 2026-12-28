import path from "node:path";
import { VIDEO_GUIDE_IDS } from "./videoGuides";

export const ALLOWED_GUIDE_MEDIA_FILES = [
  "poster.jpg",
  "en.mp4",
  "hi.mp4",
  "kn.mp4",
] as const;

export type AllowedGuideMediaFile = (typeof ALLOWED_GUIDE_MEDIA_FILES)[number];

const ALLOWED_FILES_SET = new Set<string>(ALLOWED_GUIDE_MEDIA_FILES);
const ALLOWED_IDS_SET = new Set<string>(VIDEO_GUIDE_IDS);

export function getGuideMediaRoot(baseDir = process.cwd()): string {
  return path.resolve(baseDir, "media-staging", "guides");
}

export function isAllowedGuideId(id: string): boolean {
  return typeof id === "string" && ALLOWED_IDS_SET.has(id);
}

export function isAllowedGuideMediaFile(file: string): file is AllowedGuideMediaFile {
  return typeof file === "string" && ALLOWED_FILES_SET.has(file);
}

/**
 * True ONLY inside local development with explicit opt-in flag.
 * Production builds and deployments ALWAYS fail closed (returns false).
 */
export function isLocalMediaReviewEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV === "development" && env.KADAM_LOCAL_MEDIA_REVIEW?.trim() === "true";
}

function isLoopbackHostValue(raw: string | null): boolean {
  if (!raw) return false;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return false;
  // IPv6 literal with optional port: [::1] or [::1]:3000
  if (trimmed.startsWith("[")) {
    const close = trimmed.indexOf("]");
    if (close === -1) return false;
    return trimmed.slice(1, close) === "::1";
  }
  const hostname = trimmed.split(":")[0];
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function isLoopbackOriginUrl(raw: string | null): boolean {
  if (!raw) return true; // Absent Origin/Referer is valid for direct same-origin media requests.
  try {
    const parsed = new URL(raw);
    return isLoopbackHostValue(parsed.host);
  } catch {
    return false;
  }
}

/**
 * Defense-in-depth loopback request check.
 * NOTE: Next.js Web Request does not expose raw socket.remoteAddress, so the local
 * dev review server MUST also be bound strictly to 127.0.0.1 (`next dev -H 127.0.0.1`).
 */
export function isLoopbackRequest(headers: Headers): boolean {
  if (!isLoopbackHostValue(headers.get("host"))) return false;
  if (!isLoopbackOriginUrl(headers.get("origin"))) return false;
  if (!isLoopbackOriginUrl(headers.get("referer"))) return false;

  const forwardedHost = headers.get("x-forwarded-host");
  if (forwardedHost && !isLoopbackHostValue(forwardedHost)) return false;

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp && realIp !== "127.0.0.1" && realIp !== "::1") return false;

  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first && first !== "127.0.0.1" && first !== "::1") return false;
  }
  return true;
}

/**
 * Strictly validates guide ID + filename allowlists and guarantees path containment
 * inside `media-staging/guides/`. Returns null on any invalid/traversal attempt.
 */
export function resolveStagedGuideMediaPath(
  id: string,
  file: string,
  baseDir = process.cwd(),
): string | null {
  if (!isAllowedGuideId(id) || !isAllowedGuideMediaFile(file)) return null;
  if (id.includes("..") || id.includes("/") || id.includes("\\")) return null;
  if (file.includes("..") || file.includes("/") || file.includes("\\")) return null;

  const root = getGuideMediaRoot(baseDir);
  const resolved = path.resolve(root, id, file);
  if (!resolved.startsWith(root + path.sep)) return null;
  return resolved;
}

export function getGuideMediaContentType(file: AllowedGuideMediaFile): string {
  return file.endsWith(".mp4") ? "video/mp4" : "image/jpeg";
}

export type ParsedByteRange =
  | { kind: "none" }
  | { kind: "invalid" }
  | { kind: "valid"; start: number; end: number };

/** Parses a single HTTP `Range: bytes=start-end` header against file size. */
export function parseByteRange(header: string | null, totalSize: number): ParsedByteRange {
  if (!header) return { kind: "none" };
  if (totalSize <= 0) return { kind: "invalid" };
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!match) return { kind: "invalid" };

  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return { kind: "invalid" };

  if (!rawStart) {
    const suffix = Number(rawEnd);
    if (!Number.isInteger(suffix) || suffix <= 0) return { kind: "invalid" };
    return {
      kind: "valid",
      start: Math.max(0, totalSize - suffix),
      end: totalSize - 1,
    };
  }

  const start = Number(rawStart);
  const end = rawEnd ? Number(rawEnd) : totalSize - 1;
  if (!Number.isInteger(start) || !Number.isInteger(end)) return { kind: "invalid" };
  if (start < 0 || start >= totalSize || end < start) return { kind: "invalid" };

  return {
    kind: "valid",
    start,
    end: Math.min(end, totalSize - 1),
  };
}
