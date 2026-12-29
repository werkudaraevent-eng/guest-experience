import { resultSchema } from "@/lib/main-wam/nilai";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { olympicsBoard, saveOlympicsResult } from "@/lib/server/main-wam/nilai";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";

export const dynamic = "force-dynamic";

/** GET: the matches and the juara of every sport, the points per kelompok, and the server's clock (Panitia WAM and every Navigator WAM). */
export async function GET() {
  return handle(async () => {
    apiOnlyFor(await requireMainWamApi(), "lapangan");
    return success(await olympicsBoard(), "Hasil dimuat.");
  });
}

/** PUT {sportId, winners: [juara 1, 2, 3]}: the kelompok ids, null for a place still empty → the board again. */
export async function PUT(request: Request) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "lapangan");
    checkOrigin(request);
    const input = validate(resultSchema, await readJson(request, 2_000));
    await limitPerPerson("nilai", context.viewer.id, 120);
    return success(await saveOlympicsResult(context, input, new Date()), "Hasil disimpan.");
  });
}
