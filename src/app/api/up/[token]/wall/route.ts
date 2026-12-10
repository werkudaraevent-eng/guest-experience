import { wallFeed } from "@/lib/server/up/albums";
import { handle, success } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/**
 * GET: what the album's wall shows now (the newest items not hidden). The wall asks every few seconds and every phone every
 * 20 seconds, all from the office's one address, so no per-address limit here: it only reads what the wall already shows.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  return handle(async () => {
    const { token } = await params;
    const response = success(await wallFeed(token), "OK");
    response.headers.set("Cache-Control", "no-store");
    return response;
  });
}
