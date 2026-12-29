import { poolsSchema } from "@/lib/main-wam/nilai";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { savePools } from "@/lib/server/main-wam/nilai";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";

export const dynamic = "force-dynamic";

/** PUT {sportId, pools}: the kelompok ids of pool A and B (heat 1 and 2 for renang), until the first match begins → the board. */
export async function PUT(request: Request) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "lapangan");
    checkOrigin(request);
    const input = validate(poolsSchema, await readJson(request, 2_000));
    await limitPerPerson("nilai", context.viewer.id, 120);
    return success(await savePools(context, input, new Date()), "Pembagian disimpan.");
  });
}
