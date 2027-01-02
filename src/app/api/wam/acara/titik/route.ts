import { gatherPingSchema } from "@/lib/main-wam/titik";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { limitPerPerson } from "@/lib/server/main-wam/panitia/common";
import { saveGatherPing } from "@/lib/server/main-wam/titik";

export const dynamic = "force-dynamic";

/** POST {run, position} or {run, state}: where this phone is for the open titik kumpul → {open, arrived}. The position is judged and dropped. */
export async function POST(request: Request) {
  return handle(async () => {
    const context = await requireMainWamApi();
    checkOrigin(request);
    const input = validate(gatherPingSchema, await readJson(request, 1_000));
    await limitPerPerson("titik", context.viewer.id, 60);
    return success(await saveGatherPing(context, input));
  });
}
