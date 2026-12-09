import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { adminViewer } from "@/lib/server/hosting/admin";
import { visitPhotoDownload } from "@/lib/server/hosting/gallery";
import { enforceRateLimit, handle, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";
const idSchema = z.uuid("Kunjungan tidak dikenal.");
const photoSchema = z.uuid("Foto tidak dikenal.");

/** GET: downloads the original of a visit photo from Admin Hosting (the "hosting" grant or the super admin). */
export async function GET(request: Request, context: { params: Promise<{ id: string; photoId: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    await enforceRateLimit(request, "hosting-photos-admin", 600);
    const { id, photoId } = await context.params;
    const url = await visitPhotoDownload(await adminViewer(), validate(idSchema, id), validate(photoSchema, photoId));
    return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "no-store" } });
  });
}
