import { z } from "zod";
import { adminRsvpEditSchema } from "@/lib/validation";
import { deleteAdminRsvp, updateAdminRsvp } from "@/lib/server/responses";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin, requireEventAccess } from "@/lib/server/admin-session";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string; rsvpId: string }> };
const ids = async (params: Params["params"]) => { const { id, rsvpId } = await params; return { id: validate(z.uuid(), id), rsvpId: validate(z.uuid(), rsvpId) }; };

/** PATCH: "Ubah jawaban", only for an answer the committee entered. */
export async function PATCH(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { id, rsvpId } = await ids(params);
    await requireEventAccess(id);
    const input = validate(adminRsvpEditSchema, await readJson(request, 10_000));
    return success(await updateAdminRsvp(id, rsvpId, input), `Jawaban ${input.name} diperbarui.`);
  });
}

/** DELETE: "Hapus jawaban", only for an answer the committee entered. */
export async function DELETE(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { id, rsvpId } = await ids(params);
    await requireEventAccess(id);
    await deleteAdminRsvp(id, rsvpId);
    return success(null, "Jawaban dihapus.");
  });
}
