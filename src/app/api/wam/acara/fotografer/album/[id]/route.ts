import { albumScope } from "@/lib/main-wam/fotografer/schema";
import { handle, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { appAlbumPage } from "@/lib/server/main-wam/fotografer/gallery";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** GET ?sebelum=<cursor "f~…">: one page (60) of every shown album of a source ("fotografer", "tim"; "semua" for both) or of one place (an album's id: the albums of its source for the same session, day or Umum), newest capture first; the first page carries the total. A hidden or deleted album is 404. */
export async function GET(request: Request, { params }: Params) {
  return handle(async () => {
    await requireMainWamApi();
    const id = validate(albumScope, (await params).id);
    return success(await appAlbumPage(id, new URL(request.url).searchParams.get("sebelum")), "Foto dimuat.");
  });
}
