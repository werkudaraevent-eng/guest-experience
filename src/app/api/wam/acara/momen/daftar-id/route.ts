import { decodeCursor } from "@/lib/main-wam/momen/filters";
import type { IdPage } from "@/lib/main-wam/unduh/ids";
import { ServiceError } from "@/lib/server/config";
import { handle, success } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { listOwnIds } from "@/lib/server/main-wam/momen/ids";

export const dynamic = "force-dynamic";

/**
 * GET ?sebelum=<cursor "s~…">: the ids, capture times and nothing else of ALL of the person's own photos (Fotoku: "Pilih semua", "Unduh semua"),
 * 500 a page, newest first; the first page carries the total. Only the person's own photos, behind the same gate as the other Momen reads.
 */
export async function GET(request: Request) {
  return handle(async () => {
    const context = await requireMainWamApi();
    const raw = new URL(request.url).searchParams.get("sebelum");
    const cursor = raw ? decodeCursor(raw) : null;
    if (raw && (!cursor || cursor.mode !== "semua" || !cursor.at || !cursor.id)) throw new ServiceError(422, "Daftar foto tidak dikenali. Muat ulang halaman.");
    return success<IdPage>(await listOwnIds(context, { cursor: cursor && cursor.at && cursor.id ? { at: cursor.at, id: cursor.id } : null }), "Daftar foto dimuat.");
  });
}
