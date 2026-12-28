import { isLocalMediaReviewEnabled, isLoopbackRequest } from "@/lib/exercise/localMediaGuard";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isLocalMediaReviewEnabled()) {
    return Response.json(
      { enabled: false, mode: "disabled" },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!isLoopbackRequest(request.headers)) {
    return Response.json(
      { enabled: false, mode: "disabled" },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
  return Response.json(
    { enabled: true, mode: "local_review" },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
