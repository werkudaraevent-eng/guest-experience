import { screenInputSchema } from "@/lib/tv/event-screen";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { createScreen, listScreens } from "@/lib/server/tv/event-screens";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** GET: every event screen. POST: a new one (address and name). */
export async function GET() {
  return handle(async () => { await requireApiAdmin(); return success(await listScreens(), "OK"); });
}
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    return success(await createScreen(validate(screenInputSchema, await readJson(request, 2_000))), "Layar dibuat.");
  });
}
