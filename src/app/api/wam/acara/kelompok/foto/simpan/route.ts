import { teamPhotoConfirmSchema } from "@/lib/main-wam/kelompok-foto";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { confirmTeamPhoto } from "@/lib/server/main-wam/kelompok-foto";

export const dynamic = "force-dynamic";

/** POST {key, token, size}: the photo is uploaded; check it, count the change and keep it (409 at 2 uploads). */
export async function POST(request: Request) {
  return handle(async () => {
    const context = await requireMainWamApi();
    checkOrigin(request);
    const input = validate(teamPhotoConfirmSchema, await readJson(request, 2_000));
    return success(await confirmTeamPhoto(context, input), "Foto kelompok terpasang");
  });
}
