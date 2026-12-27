import { awardActionSchema } from "@/lib/main-wam/award-night";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { loadAward, saveAward } from "@/lib/server/main-wam/award-night";
import { awardScreenPath } from "@/lib/server/main-wam/layar";

export const dynamic = "force-dynamic";

const SAVED = { kunci: "Skor dikunci.", buka: "Kunci skor dibuka.", layar: "Layar TV diperbarui." } as const;

/** GET: the score lock, the ranking, the Karaoke Top 3 and what the big screen shows. */
export function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success(await loadAward(await awardScreenPath()));
  });
}

/** PUT: lock or unlock the scores, or pick what the big screen shows; answers the whole card. */
export function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(awardActionSchema, await readJson(request, 1_000));
    await saveAward(input);
    return success(await loadAward(await awardScreenPath()), SAVED[input.action]);
  });
}
