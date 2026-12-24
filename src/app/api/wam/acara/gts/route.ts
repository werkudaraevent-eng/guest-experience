import { gtsPlaySchema } from "@/lib/main-wam/gts";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { loadGts, playGts } from "@/lib/server/main-wam/gts";

export const dynamic = "force-dynamic";

/** GET: the Guess the Spot sessions, their levels and my tries (photos and choices only while a session is open). */
export async function GET() {
  return handle(async () => {
    const context = await requireMainWamApi();
    return success(await loadGts(context), "");
  });
}

/**
 * POST {action: "mulai", sessionId, level}: start a level (the server's clock starts).
 * POST {action: "tebak", sessionId, level, guess}: the one guess; the server works out the time and the points.
 */
export async function POST(request: Request) {
  return handle(async () => {
    const context = await requireMainWamApi();
    checkOrigin(request);
    const input = validate(gtsPlaySchema, await readJson(request, 1_000));
    const { message, ...result } = await playGts(context, input);
    return success(result, message);
  });
}
