import { uploadStartSchema } from "@/lib/main-wam/fotografer/schema";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { startTeamUpload } from "@/lib/server/main-wam/fotografer/team";
import { requireActionApi } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";

/** POST {clientId, albumKey, takenAt, width, height, size, midSize, thumbSize}: three upload addresses and a token, or the photo already kept. */
export async function POST(request: Request) {
  return handle(async () => {
    checkOrigin(request);
    const { viewer } = await requireActionApi("lapangan");
    return success(await startTeamUpload(viewer, validate(uploadStartSchema, await readJson(request, 2_000))), "Siap mengirim.");
  });
}
