import { wallFeed } from "@/lib/server/up/albums";
import { handle, success } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/**
 * GET: what the album's wall shows now (the newest items not hidden). The wall asks every few seconds and every phone every
 * 20 seconds, all from the office's one address, so no per-address limit here: it only reads what the wall already shows.
 * Vercel's edge keeps each answer for 3 seconds (and serves it while it asks again), so a hundred phones cost about one
 * function call every 3 seconds; browsers themselves keep nothing.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  return handle(async () => {
    const { token } = await params;
    const response = success(await wallFeed(token), "OK");
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Vercel-CDN-Cache-Control", "max-age=3, stale-while-revalidate=10");
    return response;
  });
}
