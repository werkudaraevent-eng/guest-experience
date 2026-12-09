import { z } from "zod";
import { photoLinkPatchSchema } from "@/lib/hosting/gallery";
import { viewerOf } from "@/lib/server/hosting/access";
import { changePhotoLink, visitPhotos } from "@/lib/server/hosting/gallery";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";
const idSchema = z.uuid("Kunjungan tidak dikenal.");

/** GET: the visit's photo link and its photos, for its owner and HR/GA (10 Dec 2026). */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const member = await requireApiMember();
    await enforceRateLimit(request, "hosting-photos", 240);
    return success(await visitPhotos(await viewerOf(member), validate(idSchema, (await context.params).id)));
  });
}

/** POST: makes the visit's upload link (or answers the one it has). */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const member = await requireApiMember();
    checkOrigin(request);
    await enforceRateLimit(request, "hosting-photos", 240);
    return success(await changePhotoLink(await viewerOf(member), validate(idSchema, (await context.params).id), { create: true }), "Tautan unggah siap.");
  });
}

/** PATCH {active?, toTv?, renew?}: switches the link on or off, sends its photos to the TV or not, or gives it a new address. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const member = await requireApiMember();
    checkOrigin(request);
    await enforceRateLimit(request, "hosting-photos", 240);
    const patch = validate(photoLinkPatchSchema, await readJson(request, 2_000));
    return success(await changePhotoLink(await viewerOf(member), validate(idSchema, (await context.params).id), patch), "Tautan disimpan.");
  });
}
