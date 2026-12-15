import { tvAudioConfirmSchema } from "@/lib/pra-wam/tv";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { confirmAudioUpload, tvAdmin } from "@/lib/server/pra-wam/tv";

export const dynamic = "force-dynamic";

/** POST {itemId, mime, size, key, token, name}: the sound file is in storage; check it and keep it with its picture row (any admin). */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    await confirmAudioUpload(validate(tvAudioConfirmSchema, await readJson(request, 4_000)));
    return success(await tvAdmin(), "Suara tersimpan di gambar ini.");
  });
}
