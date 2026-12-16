import { handle, success } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor } from "@/lib/server/main-wam/panitia/common";
import { groupsBoard } from "@/lib/server/main-wam/panitia/groups";

export const dynamic = "force-dynamic";

/** GET: the kelompok with their people (K09, panitia). */
export async function GET() {
  return handle(async () => {
    apiOnlyFor(await requireMainWamApi(), "kelola");
    return success(await groupsBoard(), "Kelompok dimuat.");
  });
}
