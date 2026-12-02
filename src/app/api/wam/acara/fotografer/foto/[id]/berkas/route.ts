import { NextResponse } from "next/server";
import { z } from "zod";
import { handle, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { appPhotoAddress, parseVariant } from "@/lib/server/main-wam/fotografer/gallery";
import { copyThrough } from "@/lib/server/main-wam/momen/copy";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/**
 * GET ?ukuran=kecil|sedang|besar: a photographer photo's file, a redirect to a short-lived storage address (storage stays private).
 * `&unduh=1` (Simpan foto): the 2560 px file as a download under a plain name. `&salin=1`: its bytes through this address instead of a
 * redirect (the app's fallback when the browser may not read the storage address itself). Only for a shown photo of a shown album, and
 * only for whoever Main WAM is shown to; a hidden or deleted photo, or any other id, is 404.
 */
export async function GET(request: Request, { params }: Params) {
  return handle(async () => {
    await requireMainWamApi();
    const id = validate(z.uuid("Foto tidak dikenali."), (await params).id);
    const query = new URL(request.url).searchParams;
    const { address, cacheSeconds } = await appPhotoAddress(id, parseVariant(query.get("ukuran")), { download: query.get("unduh") === "1" });
    if (query.get("salin") === "1") return copyThrough(address);
    return NextResponse.redirect(address, { status: 302, headers: { "Cache-Control": `private, max-age=${cacheSeconds}` } });
  });
}
