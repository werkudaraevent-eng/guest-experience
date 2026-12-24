import { teamPhotoStartSchema } from "@/lib/main-wam/kelompok-foto";
import { isId } from "@/lib/main-wam/admin/requests";
import { ServiceError } from "@/lib/server/config";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { adminStartTeamPhoto } from "@/lib/server/main-wam/kelompok-foto";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** POST {size}: where to upload a kelompok's photo, and the token to set it with (admin: never limited). */
export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { id } = await params;
    if (!isId(id)) throw new ServiceError(404, "Kelompok tidak ditemukan.");
    const input = validate(teamPhotoStartSchema, await readJson(request, 500));
    await enforceRateLimit(request, "mw-admin-kelompok-foto-unggah", 120);
    return success(await adminStartTeamPhoto(id, input), "Siap diunggah.");
  });
}
