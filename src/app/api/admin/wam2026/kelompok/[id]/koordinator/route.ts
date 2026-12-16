import { groupCoordinatorSchema } from "@/lib/main-wam/admin/group-moves";
import { isId } from "@/lib/main-wam/admin/requests";
import { ServiceError } from "@/lib/server/config";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { setGroupCoordinator } from "@/lib/server/main-wam/admin/groups";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** PUT {employeeId}: this member leads the kelompok (the one before stops); null leaves it without a koordinator. */
export async function PUT(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { id } = await params;
    if (!isId(id)) throw new ServiceError(404, "Kelompok tidak ditemukan.");
    const input = validate(groupCoordinatorSchema, await readJson(request, 2_000));
    return success(await setGroupCoordinator(id, input.employeeId), input.employeeId ? "Koordinator tersimpan." : "Koordinator dikosongkan.");
  });
}
