import { z } from "zod";
import { CLUE_COUNT } from "@/lib/main-wam/gts-clue";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, handle, success, validate } from "@/lib/server/http";
import { loadGameAdmin } from "@/lib/server/main-wam/admin/game";
import { CLUE_PHOTO_MAX_BYTES, setCluePhoto } from "@/lib/server/main-wam/admin/kereta";

export const dynamic = "force-dynamic";

const fieldsSchema = z.object({ id: z.string().uuid(), clue: z.coerce.number().int().min(1).max(CLUE_COUNT) });

/** POST (multipart: id, clue 1 to 5, file): the photo of one clue in Guess the Person; answers the whole page. */
export function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    if (Number(request.headers.get("content-length") ?? 0) > CLUE_PHOTO_MAX_BYTES + 64_000) throw new ServiceError(413, "Foto maksimal 6 MB.");
    const form = await request.formData().catch(() => null);
    if (!form) throw new ServiceError(400, "Kirim foto lewat formulir unggah.");
    const fields = validate(fieldsSchema, { id: form.get("id"), clue: form.get("clue") });
    const file = form.get("file");
    if (!(file instanceof Blob)) throw new ServiceError(422, "Pilih foto dulu.");
    if (file.size > CLUE_PHOTO_MAX_BYTES) throw new ServiceError(422, "Foto maksimal 6 MB.");
    await setCluePhoto(fields.id, fields.clue, new Uint8Array(await file.arrayBuffer()));
    return success(await loadGameAdmin(), "Foto clue disimpan.");
  });
}
