import { settingsSchema } from "@/lib/hosting/schemas";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { adminViewer } from "@/lib/server/hosting/admin";
import { saveOptions } from "@/lib/server/hosting/visits";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** PUT {gaGroup, relations, venues}: the GA group link and the lists, from Admin Hosting (the "hosting" grant or the super admin). */
export async function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(settingsSchema, await readJson(request, 10_000));
    return success(await saveOptions(await adminViewer(), input), "Pengaturan disimpan.");
  });
}
