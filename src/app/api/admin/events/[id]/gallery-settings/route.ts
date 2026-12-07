import { z } from "zod";
import { settingsPatch } from "@/lib/gallery-links";
import { setGuestsSeeGallery } from "@/lib/server/gallery-links";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin, requireEventAccess } from "@/lib/server/admin-session";

export const dynamic = "force-dynamic";

/** PATCH: whether guests see this event's gallery. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = validate(z.uuid(), (await params).id);
    await requireEventAccess(id);
    const { guests_see_gallery } = validate(settingsPatch, await readJson(request, 500));
    await setGuestsSeeGallery(id, guests_see_gallery);
    return success({ guests_see_gallery }, "Pengaturan galeri disimpan.");
  });
}
