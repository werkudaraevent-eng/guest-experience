import { NextResponse } from "next/server";
import { z } from "zod";
import { handle, validate } from "@/lib/server/http";
import { requireModuleApi } from "@/lib/server/main-wam/gate";
import { copyThrough } from "@/lib/server/main-wam/momen/copy";
import { mosaicPhotoAddress, mosaicPhotoView } from "@/lib/server/main-wam/momen/mosaic-items";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** GET: the large file of such a photo, a redirect to a short-lived storage address. `?unduh=1`: as a download; `&salin=1`: its bytes through here (as the Momen file route).
 * `?ukuran=kecil|sedang`: a lighter copy for the zoomed-in canvas. */
export async function GET(request: Request, { params }: Params) {
  return handle(async () => {
    await requireModuleApi("mozaik");
    const query = new URL(request.url).searchParams;
    const id = validate(z.uuid(), (await params).id);
    const size = query.get("ukuran");
    if (size) {
      const view = await mosaicPhotoView(id, validate(z.enum(["kecil", "sedang"]), size));
      const headers = { "Cache-Control": `private, max-age=${view.cacheSeconds}` };
      if ("address" in view) return NextResponse.redirect(view.address, { status: 302, headers });
      return new NextResponse(new Uint8Array(view.bytes), { headers: { ...headers, "Content-Type": "image/jpeg", Vary: "Cookie" } });
    }
    const { address, cacheSeconds } = await mosaicPhotoAddress(id, { download: query.get("unduh") === "1" });
    if (query.get("salin") === "1") return copyThrough(address);
    return NextResponse.redirect(address, { status: 302, headers: { "Cache-Control": `private, max-age=${cacheSeconds}` } });
  });
}
