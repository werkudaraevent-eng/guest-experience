import { groupPatchSchema } from "@/lib/main-wam/admin/group-moves";
import { isId } from "@/lib/main-wam/admin/requests";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";
import { changeGroup } from "@/lib/server/main-wam/panitia/groups";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** PATCH {name?, coordinatorId?} (K09, panitia): rename a kelompok, or say who leads it (null: nobody). The number never changes here. */
export async function PATCH(request: Request, { params }: Params) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "kelola");
    checkOrigin(request);
    const { id } = await params;
    if (!isId(id)) throw new ServiceError(404, "Kelompok tidak ditemukan.");
    await limitPerPerson("kelompok", context.viewer.id, 120);
    const patch = validate(groupPatchSchema, await readJson(request, 2_000));
    return success(await changeGroup(id, patch), patch.name !== undefined ? "Nama kelompok tersimpan." : "Koordinator tersimpan.");
  });
}
