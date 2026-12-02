import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { handle, success, validate } from "@/lib/server/http";
import { adminPhotos } from "@/lib/server/main-wam/fotografer/admin";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** GET ?album=<album id>&sebelum=<cursor>: a page (60) of one photographer's photos, hidden ones marked; the first page carries the total. */
export async function GET(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    const id = validate(z.uuid("Fotografer tidak dikenali."), (await params).id);
    const search = new URL(request.url).searchParams;
    const album = search.get("album");
    return success(await adminPhotos(id, { albumId: album ? validate(z.uuid("Album tidak dikenali."), album) : null, before: search.get("sebelum") }), "");
  });
}
