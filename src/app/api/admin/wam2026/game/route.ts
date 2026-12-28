import { z } from "zod";
import { gameActionSchema } from "@/lib/main-wam/admin/game-data";
import { CLUE_COUNT } from "@/lib/main-wam/gts-clue";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { GAME_PHOTO_MAX_BYTES, loadGameAdmin, saveGameAction, setGamePhoto } from "@/lib/server/main-wam/admin/game";

export const dynamic = "force-dynamic";

/** GET: the whole Game dan WLM page from the game tables. */
export function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success(await loadGameAdmin());
  });
}

/** PUT: one change (a spot, slot, ride, Bingo square, karaoke pair or vote); answers the whole page. */
export function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(gameActionSchema, await readJson(request, 64_000));
    return success(await saveGameAction(input), "Perubahan game disimpan.");
  });
}

const photoFields = z.object({ kind: z.enum(["spot", "ride", "bingo", "clue"]), id: z.string().uuid(), clue: z.coerce.number().int().min(1).max(CLUE_COUNT) });

/** POST (multipart: kind, id, file, and clue 1 to 5 for kind "clue"): the photo of a spot, a ride, a BNS mission's place or a clue. */
export function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const length = Number(request.headers.get("content-length") ?? 0);
    if (length > GAME_PHOTO_MAX_BYTES + 64_000) throw new ServiceError(413, "Foto maksimal 6 MB.");
    const form = await request.formData().catch(() => null);
    if (!form) throw new ServiceError(400, "Kirim foto lewat formulir unggah.");
    const fields = validate(photoFields, { kind: form.get("kind"), id: form.get("id"), clue: form.get("clue") ?? 1 });
    const file = form.get("file");
    if (!(file instanceof Blob)) throw new ServiceError(422, "Pilih foto dulu.");
    if (file.size > GAME_PHOTO_MAX_BYTES) throw new ServiceError(422, "Foto maksimal 6 MB.");
    const data = await setGamePhoto(fields.kind, fields.id, new Uint8Array(await file.arrayBuffer()), fields.clue);
    return success(data, "Foto disimpan.");
  });
}
