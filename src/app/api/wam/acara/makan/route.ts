import { mealSaveSchema } from "@/lib/main-wam/makan";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { mealsForMe, saveMeal } from "@/lib/server/main-wam/makan";
import { limitPerson } from "@/lib/server/main-wam/peserta/limit";

export const dynamic = "force-dynamic";

/** GET: the meal vote with my picks; null when it is not shown to me. */
export async function GET() {
  return handle(async () => {
    const context = await requireMainWamApi();
    return success({ meals: await mealsForMe(context, new Date()) }, "Menu makan dimuat.");
  });
}

/** POST {meal, picks}: what I eat at one meal, replacing an earlier answer, while the vote is open. */
export async function POST(request: Request) {
  return handle(async () => {
    const context = await requireMainWamApi();
    checkOrigin(request);
    const input = validate(mealSaveSchema, await readJson(request, 2_000));
    await limitPerson("makan-simpan", context.viewer.id, 60);
    return success({ meals: await saveMeal(context, input, new Date()) }, "Pilihanmu tersimpan.");
  });
}
