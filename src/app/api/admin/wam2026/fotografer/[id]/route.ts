import { z } from "zod";
import { photographerSchema } from "@/lib/main-wam/fotografer/schema";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { changePhotographer, removePhotographer } from "@/lib/server/main-wam/fotografer/admin";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };
const idOf = async ({ params }: Params) => validate(z.uuid("Fotografer tidak dikenali."), (await params).id);

/** PATCH {name, studio?, expiresAt?}: change a photographer (the link stays). */
export async function PATCH(request: Request, context: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(photographerSchema, await readJson(request, 2_000));
    await changePhotographer(await idOf(context), input);
    return success(null, "Fotografer tersimpan.");
  });
}

/** DELETE: a photographer with no photo left (otherwise 409: revoke the link, or delete the albums first). */
export async function DELETE(request: Request, context: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    await removePhotographer(await idOf(context));
    return success(null, "Fotografer dihapus.");
  });
}
