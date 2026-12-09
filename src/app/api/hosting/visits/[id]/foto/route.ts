import { z } from "zod";
import { viewerOf } from "@/lib/server/hosting/access";
import { storeVisitPhoto, VISIT_PHOTO_MAX_BYTES } from "@/lib/server/hosting/photos";
import { assertCanChange, discardUnusedPhotos } from "@/lib/server/hosting/visits";
import { discardPhotosSchema } from "@/lib/hosting/schemas";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";
const idSchema = z.uuid("Kunjungan tidak dikenal.");
const TOO_BIG = "Ukuran foto paling besar 4 MB.";

/**
 * POST (multipart, field "file"): a photo for the lobby TV of a visit, by its owner or HR/GA (9 Dec 2026). JPEG, PNG or WebP by its
 * first bytes (never SVG), 4 MB at most; the server turns it upright, makes it at most 2000 px, stores it as WebP in private
 * storage and answers the address the TV loads it from, with its size and whether it is small for a TV.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const member = await requireApiMember();
    checkOrigin(request);
    await enforceRateLimit(request, "hosting-foto", 60);
    const id = validate(idSchema, (await context.params).id);
    await assertCanChange(await viewerOf(member), id);
    if (Number(request.headers.get("content-length")) > VISIT_PHOTO_MAX_BYTES + 8192) throw new ServiceError(413, TOO_BIG);
    const form = await request.formData().catch(() => { throw new ServiceError(400, "Unggahan tidak terbaca. Pilih fotonya lagi."); });
    const file = form.get("file");
    if (!(file instanceof File)) throw new ServiceError(422, "Periksa kembali isian formulir.", { file: ["Pilih satu berkas foto."] });
    if (file.size > VISIT_PHOTO_MAX_BYTES) throw new ServiceError(413, TOO_BIG);
    return success(await storeVisitPhoto(id, new Uint8Array(await file.arrayBuffer())), "Foto tersimpan.");
  });
}

/** DELETE {srcs}: photos the person chose and did not keep; only this visit's own, and none that the screen uses (the saved visit decides). */
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const member = await requireApiMember();
    checkOrigin(request);
    await enforceRateLimit(request, "hosting-foto", 60);
    const id = validate(idSchema, (await context.params).id);
    const { srcs } = validate(discardPhotosSchema, await readJson(request, 8_000));
    return success({ removed: await discardUnusedPhotos(await viewerOf(member), id, srcs) }, "Foto dibersihkan.");
  });
}
