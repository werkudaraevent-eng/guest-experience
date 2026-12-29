import { mealsSettingsSchema } from "@/lib/main-wam/makan";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { setMeals } from "@/lib/server/main-wam/makan";
import { readMainWamSettingsNow } from "@/lib/server/main-wam/settings";

export const dynamic = "force-dynamic";

/** PATCH {active?, closesAt?}: show or hide the meal vote, or change until when it is open; answers the board. */
export async function PATCH(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(mealsSettingsSchema, await readJson(request, 1_000));
    const board = await setMeals(await readMainWamSettingsNow(), input, new Date());
    return success(board, input.active === undefined ? "Batas waktu tersimpan." : input.active ? `Tampil untuk ${board.testing ? "penguji" : "peserta"}.` : "Disembunyikan. Pilihan yang sudah masuk tetap tersimpan.");
  });
}
