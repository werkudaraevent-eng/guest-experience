import { z } from "zod";
import { photoPatchSchema } from "@/lib/hosting/gallery";
import { viewerOf } from "@/lib/server/hosting/access";
import { removeVisitPhoto, setPhotoOnTv, visitPhotoDownload } from "@/lib/server/hosting/gallery";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";
const idSchema = z.uuid("Kunjungan tidak dikenal.");
const photoSchema = z.uuid("Foto tidak dikenal.");
type Context = { params: Promise<{ id: string; photoId: string }> };

/** GET: downloads the original of a visit photo (a short-lived address of the storage), for its owner and HR/GA. */
export async function GET(request: Request, context: Context) {
  return handle(async () => {
    const member = await requireApiMember();
    await enforceRateLimit(request, "hosting-photos-download", 600);
    const { id, photoId } = await context.params;
    const url = await visitPhotoDownload(await viewerOf(member), validate(idSchema, id), validate(photoSchema, photoId));
    return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "no-store" } });
  });
}

/** PATCH {onTv}: puts the photo on the lobby TV ("Foto acara") or takes it off. */
export async function PATCH(request: Request, context: Context) {
  return handle(async () => {
    const member = await requireApiMember();
    checkOrigin(request);
    await enforceRateLimit(request, "hosting-photos", 240);
    const { id, photoId } = await context.params;
    const { onTv } = validate(photoPatchSchema, await readJson(request, 1_000));
    return success(await setPhotoOnTv(await viewerOf(member), validate(idSchema, id), validate(photoSchema, photoId), onTv), onTv ? "Foto tampil di TV." : "Foto turun dari TV.");
  });
}

/** DELETE: removes the photo and its files. */
export async function DELETE(request: Request, context: Context) {
  return handle(async () => {
    const member = await requireApiMember();
    checkOrigin(request);
    await enforceRateLimit(request, "hosting-photos", 240);
    const { id, photoId } = await context.params;
    await removeVisitPhoto(await viewerOf(member), validate(idSchema, id), validate(photoSchema, photoId));
    return success({ removed: true }, "Foto dihapus.");
  });
}
