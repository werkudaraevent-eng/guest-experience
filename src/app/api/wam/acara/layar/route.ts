import { handle, success } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { liveGames } from "@/lib/server/main-wam/layar";

export const dynamic = "force-dynamic";

/** GET: the games whose Lihat live is on, so an open game screen shows or hides its icon. */
export async function GET() {
  return handle(async () => {
    await requireMainWamApi();
    return success({ games: await liveGames() }, "");
  });
}
