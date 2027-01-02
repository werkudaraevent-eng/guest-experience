import { albumScope } from "@/lib/main-wam/fotografer/schema";
import type { IdPage } from "@/lib/main-wam/unduh/ids";
import { handle, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { appAlbumIds } from "@/lib/server/main-wam/fotografer/gallery";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/**
 * GET ?sebelum=<cursor "f~…">: the ids, capture times and file sizes of ALL shown photos of the same scope as the grid ("fotografer", "tim", "semua" or an album's id;
 * "Pilih semua", "Unduh semua"), 500 a page, newest capture first. A hidden or deleted album is 404; hidden and deleted photos are not in the list.
 */
export async function GET(request: Request, { params }: Params) {
  return handle(async () => {
    await requireMainWamApi();
    const id = validate(albumScope, (await params).id);
    return success<IdPage>(await appAlbumIds(id, new URL(request.url).searchParams.get("sebelum")), "Daftar foto dimuat.");
  });
}
