import { handle, success } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor } from "@/lib/server/main-wam/panitia/common";
import { panitiaMisiReview } from "@/lib/server/main-wam/panitia/misi-review";

export const dynamic = "force-dynamic";

/** GET: the mission photos waiting for a decision (panitia; anyone else: 404). */
export async function GET() {
  return handle(async () => {
    apiOnlyFor(await requireMainWamApi({ readOnly: true }), "lapangan", "misi");
    return success({ items: await panitiaMisiReview() }, "");
  });
}
