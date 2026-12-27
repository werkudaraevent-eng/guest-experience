import { uploadConfirmSchema } from "@/lib/main-wam/fotografer/schema";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { confirmTeamUpload } from "@/lib/server/main-wam/fotografer/team";
import { requireActionApi } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";

/** POST {…the same as unggah, token}: the three files arrived; keep the photo (participants see it in Galeri at once). */
export async function POST(request: Request) {
  return handle(async () => {
    checkOrigin(request);
    const { viewer } = await requireActionApi("lapangan");
    return success(await confirmTeamUpload(viewer, validate(uploadConfirmSchema, await readJson(request, 2_000))), "Terkirim.");
  });
}
