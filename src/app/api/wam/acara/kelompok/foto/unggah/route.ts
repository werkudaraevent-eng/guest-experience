import { teamPhotoStartSchema } from "@/lib/main-wam/kelompok-foto";
import { checkOrigin, enforcePersonRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { startTeamPhoto } from "@/lib/server/main-wam/kelompok-foto";

export const dynamic = "force-dynamic";

/** POST {size}: where to upload my kelompok's photo, and the token to keep it with (members only; 409 at 2 uploads). */
export async function POST(request: Request) {
  return handle(async () => {
    const context = await requireMainWamApi();
    checkOrigin(request);
    const input = validate(teamPhotoStartSchema, await readJson(request, 500));
    // Per person, not per network: at the venue everyone shares one Wi-Fi address.
    await enforcePersonRateLimit("mw-kelompok-foto-unggah", context.viewer.id, 30);
    return success(await startTeamPhoto(context, input), "Siap diunggah.");
  });
}
