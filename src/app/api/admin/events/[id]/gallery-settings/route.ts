import { z } from "zod";
import { settingsPatch } from "@/lib/gallery-links";
import { setGallerySettings } from "@/lib/server/gallery-links";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin, requireEventAccess } from "@/lib/server/admin-session";

export const dynamic = "force-dynamic";

/** PATCH: whether guests see this event's gallery, and whether its photos may play on the TV. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = validate(z.uuid(), (await params).id);
    await requireEventAccess(id);
    const patch = validate(settingsPatch, await readJson(request, 500));
    await setGallerySettings(id, patch);
    return success(patch, "Pengaturan galeri disimpan.");
  });
}
