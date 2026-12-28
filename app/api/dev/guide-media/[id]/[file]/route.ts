import fs from "node:fs";
import { Readable } from "node:stream";
import {
  getGuideMediaContentType,
  isAllowedGuideMediaFile,
  isLocalMediaReviewEnabled,
  isLoopbackRequest,
  parseByteRange,
  resolveStagedGuideMediaPath,
} from "@/lib/exercise/localMediaGuard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function toWebStream(stream: fs.ReadStream, signal: AbortSignal): ReadableStream<Uint8Array> {
  const onAbort = () => {
    stream.destroy();
  };
  if (signal.aborted) {
    stream.destroy();
  } else {
    signal.addEventListener("abort", onAbort, { once: true });
  }
  stream.once("close", () => {
    signal.removeEventListener("abort", onAbort);
  });
  return Readable.toWeb(stream) as unknown as ReadableStream<Uint8Array>;
}

/**
 * Strictly development-only, localhost-only preview endpoint for staged guide assets.
 * - Fails closed with 404 in production builds or when KADAM_LOCAL_MEDIA_REVIEW !== "true".
 * - Rejects non-loopback requests with 403 (and dev server should bind to 127.0.0.1).
 * - Enforces exact guide ID & filename allowlists + path containment under media-staging/guides/.
 * - Supports HTTP Range (206 Partial Content) for reliable MP4 seeking.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; file: string }> },
) {
  if (!isLocalMediaReviewEnabled()) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  if (!isLoopbackRequest(request.headers)) {
    return new Response(null, { status: 403, headers: { "Cache-Control": "no-store" } });
  }

  const { id, file } = await context.params;
  if (!isAllowedGuideMediaFile(file)) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  const filePath = resolveStagedGuideMediaPath(id, file);
  if (!filePath) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  let stat: fs.Stats;
  try {
    stat = await fs.promises.stat(filePath);
    if (!stat.isFile()) {
      return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
    }
  } catch {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  const contentType = getGuideMediaContentType(file);
  const baseHeaders: Record<string, string> = {
    "Content-Type": contentType,
    "Accept-Ranges": "bytes",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };

  const range = parseByteRange(request.headers.get("range"), stat.size);
  if (range.kind === "invalid") {
    return new Response(null, {
      status: 416,
      headers: {
        ...baseHeaders,
        "Content-Range": `bytes */${stat.size}`,
      },
    });
  }

  if (range.kind === "valid") {
    const length = range.end - range.start + 1;
    const stream = fs.createReadStream(filePath, { start: range.start, end: range.end });
    return new Response(toWebStream(stream, request.signal), {
      status: 206,
      headers: {
        ...baseHeaders,
        "Content-Range": `bytes ${range.start}-${range.end}/${stat.size}`,
        "Content-Length": String(length),
      },
    });
  }

  const stream = fs.createReadStream(filePath);
  return new Response(toWebStream(stream, request.signal), {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Length": String(stat.size),
    },
  });
}
