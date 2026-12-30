import { handle, success } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { olympicsForAll } from "@/lib/server/main-wam/nilai";

export const dynamic = "force-dynamic";

/** GET: the matches and the medal table of Gelanggang Nusantara and who won each sport, for everyone signed in; never the Klasemen points. */
export async function GET() {
  return handle(async () => {
    await requireMainWamApi();
    return success(await olympicsForAll(), "Hasil dimuat.");
  });
}
