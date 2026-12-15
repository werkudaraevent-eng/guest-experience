import { screenFeed } from "@/lib/server/tv/event-screens";
import { handle, success } from "@/lib/server/http";
import { ServiceError } from "@/lib/server/config";

export const dynamic = "force-dynamic";

/** GET: what the event screen shows now (Layar acara, 15 Des 2026). Asked every 2 s by the screen; kept 1 s at Vercel's edge. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    const feed = await screenFeed((await params).slug);
    if (!feed) throw new ServiceError(404, "Layar ini tidak ditemukan.");
    const response = success(feed, "OK");
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Vercel-CDN-Cache-Control", "max-age=1, stale-while-revalidate=5");
    return response;
  });
}
