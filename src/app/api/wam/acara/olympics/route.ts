import { handle, success } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { olympicsForAll } from "@/lib/server/main-wam/nilai";

export const dynamic = "force-dynamic";

/** GET: who won each sport of WAM Olympics, for everyone signed in; never the points or the count. */
export async function GET() {
  return handle(async () => {
    await requireMainWamApi();
    return success(await olympicsForAll(), "Hasil WAM Olympics dimuat.");
  });
}
