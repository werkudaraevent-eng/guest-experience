import { settingsSchema } from "@/lib/hosting/schemas";
import { viewerOf } from "@/lib/server/hosting/access";
import { saveOptions } from "@/lib/server/hosting/visits";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";

/** PUT {gaGroup, relations, venues}: the GA group link and the lists, for HR/GA only. */
export async function PUT(request: Request) {
  return handle(async () => {
    const member = await requireApiMember();
    checkOrigin(request);
    const input = validate(settingsSchema, await readJson(request, 10_000));
    return success(await saveOptions(await viewerOf(member), input), "Pengaturan disimpan.");
  });
}
