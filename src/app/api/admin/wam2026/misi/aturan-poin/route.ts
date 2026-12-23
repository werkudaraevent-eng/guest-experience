import { pointRulesSchema } from "@/lib/main-wam/poin";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { readPointRules, savePointRules } from "@/lib/server/main-wam/poin";

export const dynamic = "force-dynamic";

/** GET: the point rules for Momen, gratitude and Jejak karbon, and whether migration 202612230002 is in. */
export async function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success(await readPointRules());
  });
}

/** POST {momenPoints, momenCooldownMin, gratitudeMin, gratitudeMax, karbonPoints}: keep the rules. */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(pointRulesSchema, await readJson(request, 1_000));
    return success({ rules: await savePointRules(input), migrated: true }, "Aturan poin tersimpan.");
  });
}
