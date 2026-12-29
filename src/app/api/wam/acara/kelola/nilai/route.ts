import { manualSchema } from "@/lib/main-wam/nilai";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { saveManual } from "@/lib/server/main-wam/nilai";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";

export const dynamic = "force-dynamic";

/** PUT {key, values}: the points of every kelompok by id, or {} to take them away; Panitia WAM only → every item again. */
export async function PUT(request: Request) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "kelola");
    checkOrigin(request);
    const input = validate(manualSchema, await readJson(request, 4_000));
    await limitPerPerson("nilai", context.viewer.id, 120);
    return success(await saveManual(context, input, new Date()), "Nilai disimpan.");
  });
}
