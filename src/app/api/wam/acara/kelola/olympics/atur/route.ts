import { setupSchema } from "@/lib/main-wam/nilai";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { saveOlympicsSetup } from "@/lib/server/main-wam/nilai";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";

export const dynamic = "force-dynamic";

/** PUT {points: [juara 1, 2, 3], sports}: Panitia WAM only; juara already filled in are counted again → the board. */
export async function PUT(request: Request) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "kelola");
    checkOrigin(request);
    const input = validate(setupSchema, await readJson(request, 4_000));
    await limitPerPerson("nilai", context.viewer.id, 120);
    return success(await saveOlympicsSetup(input, new Date()), "Pengaturan disimpan.");
  });
}
