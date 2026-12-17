import { shirtState, shirtStateLine, shirtWindowSchema } from "@/lib/pra-wam/shirt-size";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { saveShirtWindow } from "@/lib/server/pra-wam/shirt-size";

export const dynamic = "force-dynamic";

/** PUT {enabled, opensAt, closesAt}: when people may choose their shirt size (any admin). */
export async function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(shirtWindowSchema, await readJson(request, 1_000));
    const window = await saveShirtWindow({ enabled: input.enabled, opensAt: input.opensAt, closesAt: input.closesAt });
    const now = new Date();
    return success({ window, state: shirtState(window, now) }, `Tersimpan. ${shirtStateLine(window, now)}`);
  });
}
