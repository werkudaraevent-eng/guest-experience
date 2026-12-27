import { handle, success } from "@/lib/server/http";
import { bingoReview } from "@/lib/server/main-wam/bingo";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor } from "@/lib/server/main-wam/panitia/common";

export const dynamic = "force-dynamic";

/** GET: the Night Bingo photos waiting for review and the approved ones (panitia only; 404 for anyone else). */
export async function GET() {
  return handle(async () => {
    apiOnlyFor(await requireMainWamApi({ readOnly: true }), "lapangan");
    return success(await bingoReview(), "");
  });
}
