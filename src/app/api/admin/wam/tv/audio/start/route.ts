import { tvAudioStartSchema } from "@/lib/pra-wam/tv";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { startAudioUpload } from "@/lib/server/pra-wam/tv";

export const dynamic = "force-dynamic";

/** POST {itemId, mime, size}: an upload address for the sound file of one picture row, and a token to confirm it with (any admin). */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    return success(await startAudioUpload(validate(tvAudioStartSchema, await readJson(request, 2_000))), "Alamat unggah siap.");
  });
}
