import { decodeTaggedCursor } from "@/lib/main-wam/momen/tagged";
import type { IdPage } from "@/lib/main-wam/unduh/ids";
import { ServiceError } from "@/lib/server/config";
import { handle, success } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { listTaggedIds } from "@/lib/server/main-wam/momen/tagged";

export const dynamic = "force-dynamic";

/**
 * GET ?sebelum=<cursor "t~…">: the ids and capture times of ALL the photos that tag the person (Ditandai: "Pilih semua", "Unduh semua"), with
 * the very same rules as the tab (shown, past their 5 seconds, not the person's own, not reported by them). 500 a page.
 */
export async function GET(request: Request) {
  return handle(async () => {
    const context = await requireMainWamApi();
    const cursor = decodeTaggedCursor(new URL(request.url).searchParams.get("sebelum"));
    if (cursor === false) throw new ServiceError(422, "Daftar foto tidak dikenali. Muat ulang halaman.");
    return success<IdPage>(await listTaggedIds(context, { cursor }), "Daftar foto dimuat.");
  });
}
