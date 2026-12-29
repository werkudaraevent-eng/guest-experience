import { mealMenuInputSchema } from "@/lib/main-wam/makan";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { setMealMenu } from "@/lib/server/main-wam/makan";
import { readMainWamSettingsNow } from "@/lib/server/main-wam/settings";

export const dynamic = "force-dynamic";

/** PUT {meal, version, accept?}: one meal's menu; not saved, with the names, when people would have to choose again and Admin has not said yes. */
export async function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(mealMenuInputSchema, await readJson(request, 100_000));
    const answer = await setMealMenu(await readMainWamSettingsNow(), input, new Date());
    return success(answer, answer.saved ? "Menu tersimpan. Peserta langsung melihatnya." : "Belum disimpan.");
  });
}
