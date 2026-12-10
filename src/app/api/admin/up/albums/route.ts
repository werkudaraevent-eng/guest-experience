import { albumInputSchema } from "@/lib/up/album";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { createAlbum, listAlbums } from "@/lib/server/up/albums";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** GET: every album (null before the migration). POST: a new album. Admin Unggah foto (the TV grant or the super admin). */
export async function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success(await listAlbums(), "OK");
  });
}
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    return success(await createAlbum(validate(albumInputSchema, await readJson(request, 10_000))), "Album dibuat.");
  });
}
