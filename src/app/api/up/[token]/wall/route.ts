import { wallFeed } from "@/lib/server/up/albums";
import { enforceRateLimit, handle, success } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** GET: what the album's wall shows now (the newest items not hidden). The wall asks every few seconds. */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  return handle(async () => {
    await enforceRateLimit(request, "up-wall", 2_000);
    const { token } = await params;
    const response = success(await wallFeed(token), "OK");
    response.headers.set("Cache-Control", "no-store");
    return response;
  });
}
