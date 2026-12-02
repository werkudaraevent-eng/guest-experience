import { z } from "zod";
import { checkOrigin, handle, success, validate } from "@/lib/server/http";
import { authorizeLink, deleteOwnPhoto } from "@/lib/server/main-wam/fotografer/portal";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ token: string; id: string }> };

/** DELETE: one of the photographer's own photos (its three files go too, and the same file may be sent again). Someone else's photo: 404. */
export async function DELETE(request: Request, { params }: Params) {
  return handle(async () => {
    checkOrigin(request);
    const { token, id } = await params;
    const photographer = await authorizeLink(request, token);
    await deleteOwnPhoto(photographer, validate(z.uuid("Foto tidak dikenali."), id));
    return success(null, "Foto dihapus.");
  });
}
