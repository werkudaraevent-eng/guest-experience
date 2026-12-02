import { z } from "zod";
import { hiddenSchema } from "@/lib/main-wam/fotografer/schema";
import { currentAdmin, requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { hideAlbum, removeAlbum } from "@/lib/server/main-wam/fotografer/admin";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ albumId: string }> };
const idOf = async ({ params }: Params) => validate(z.uuid("Album tidak dikenali."), (await params).albumId);

/** PATCH {hidden}: hide an album (and its photos) from the app, or show it again. */
export async function PATCH(request: Request, context: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { hidden } = validate(hiddenSchema, await readJson(request, 500));
    await hideAlbum(await idOf(context), hidden, (await currentAdmin())?.name ?? "Admin");
    return success(null, hidden ? "Album disembunyikan dari aplikasi." : "Album ditampilkan lagi.");
  });
}

/** DELETE: the album and all its photos are gone, and their files are removed from storage. */
export async function DELETE(request: Request, context: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { photos } = await removeAlbum(await idOf(context), (await currentAdmin())?.name ?? "Admin");
    return success({ photos }, "Album dihapus.");
  });
}
