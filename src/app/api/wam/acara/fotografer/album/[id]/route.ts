import { z } from "zod";
import { handle, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { appAlbumPage } from "@/lib/server/main-wam/fotografer/gallery";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** GET ?sebelum=<cursor "f~…">: one page (60) of a shown album, newest capture first; the first page carries the total. A hidden or deleted album is 404. */
export async function GET(request: Request, { params }: Params) {
  return handle(async () => {
    await requireMainWamApi();
    const id = validate(z.uuid("Album tidak dikenali."), (await params).id);
    return success(await appAlbumPage(id, new URL(request.url).searchParams.get("sebelum")), "Foto dimuat.");
  });
}
