import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { adminViewer } from "@/lib/server/hosting/admin";
import { visitPhotos } from "@/lib/server/hosting/gallery";
import { enforceRateLimit, handle, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";
const idSchema = z.uuid("Kunjungan tidak dikenal.");

/** GET: a visit's photo link and photos, from Admin Hosting (the "hosting" grant or the super admin). */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    await enforceRateLimit(request, "hosting-photos-admin", 240);
    return success(await visitPhotos(await adminViewer(), validate(idSchema, (await context.params).id)));
  });
}
