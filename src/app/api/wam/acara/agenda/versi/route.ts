import { handle, success } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { sharedScheduleVersion } from "@/lib/server/main-wam/peserta/version";

export const dynamic = "force-dynamic";

/** GET: one word that changes when a published session or a travel step changes (an open app reloads its screen then). */
export async function GET() {
  return handle(async () => {
    await requireMainWamApi();
    return success({ version: await sharedScheduleVersion() }, "Versi jadwal dimuat.");
  });
}
