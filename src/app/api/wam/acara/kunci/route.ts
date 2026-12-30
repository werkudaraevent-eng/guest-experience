import { handle, success } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { lockedGames } from "@/lib/server/main-wam/kunci";

export const dynamic = "force-dynamic";

/** GET: the games that show only their guide now, so an open screen swaps when one is opened or locked. */
export async function GET() {
  return handle(async () => {
    const { settings, viewer } = await requireMainWamApi({ readOnly: true });
    return success({ locked: await lockedGames(settings, viewer) }, "");
  });
}
