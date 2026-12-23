import { groupInputSchema, groupPatchBodySchema } from "@/lib/main-wam/admin/groups";
import { isId } from "@/lib/main-wam/admin/requests";
import { ServiceError } from "@/lib/server/config";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { deleteGroup, setGroupIdentity, setMemberRole, updateGroup } from "@/lib/server/main-wam/admin/groups";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

async function groupId(params: Params["params"]): Promise<string> {
  const { id } = await params;
  if (!isId(id)) throw new ServiceError(404, "Kelompok tidak ditemukan.");
  return id;
}

/** PUT {number, name}: renumber a kelompok. The name is fixed: a different one is refused (409). */
export async function PUT(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = await groupId(params);
    const input = validate(groupInputSchema, await readJson(request, 2_000));
    return success(await updateGroup(id, input), "Kelompok tersimpan.");
  });
}

/**
 * PATCH {tagline, specialization, motto}: the team's identity; or {employeeId, role}: one member's role ("" clears it).
 * The name is not part of either. Before migration 202612230002 both answer 503 with the migration's name.
 */
export async function PATCH(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = await groupId(params);
    const input = validate(groupPatchBodySchema, await readJson(request, 2_000));
    if ("employeeId" in input) return success(await setMemberRole(id, input), input.role ? "Peran tersimpan." : "Peran dikosongkan.");
    return success(await setGroupIdentity(id, input), "Identitas tim tersimpan.");
  });
}

/** DELETE: the kelompok goes, its people have none (refused once it has Momen photos for its members). */
export async function DELETE(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = await groupId(params);
    return success(await deleteGroup(id), "Kelompok dihapus.");
  });
}
