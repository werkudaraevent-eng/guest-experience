import { handle, success } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor } from "@/lib/server/main-wam/panitia/common";
import { choiceResults } from "@/lib/server/main-wam/pilihan";

export const dynamic = "force-dynamic";

/** GET: every choice sent, newest first, with its numbers (panitia). */
export async function GET() {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "kelola");
    return success(await choiceResults(context, new Date()), "Hasil pilihan dimuat.");
  });
}
