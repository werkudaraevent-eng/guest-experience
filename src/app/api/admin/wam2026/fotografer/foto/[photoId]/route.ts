import { z } from "zod";
import { hiddenSchema } from "@/lib/main-wam/fotografer/schema";
import { currentAdmin, requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { hidePhoto, removePhoto } from "@/lib/server/main-wam/fotografer/admin";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ photoId: string }> };
const idOf = async ({ params }: Params) => validate(z.uuid("Foto tidak dikenali."), (await params).photoId);

/** PATCH {hidden}: hide a photo from the app (the photographer still sees it), or show it again. */
export async function PATCH(request: Request, context: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { hidden } = validate(hiddenSchema, await readJson(request, 500));
    await hidePhoto(await idOf(context), hidden, (await currentAdmin())?.name ?? "Admin");
    return success(null, hidden ? "Foto disembunyikan dari aplikasi." : "Foto ditampilkan lagi.");
  });
}

/** DELETE: the photo is gone for everyone and its files are removed from storage. */
export async function DELETE(request: Request, context: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    await removePhoto(await idOf(context), (await currentAdmin())?.name ?? "Admin");
    return success(null, "Foto dihapus.");
  });
}
