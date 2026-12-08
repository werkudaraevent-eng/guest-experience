import { createVisitSchema } from "@/lib/hosting/schemas";
import { viewerOf } from "@/lib/server/hosting/access";
import { createVisit } from "@/lib/server/hosting/visits";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";

/** POST {title, date, time, endTime, place, pic, mode, minisite, guests[], carry?}: a new visit of the signed-in person. */
export async function POST(request: Request) {
  return handle(async () => {
    const member = await requireApiMember();
    checkOrigin(request);
    await enforceRateLimit(request, "hosting-buat", 120);
    const input = validate(createVisitSchema, await readJson(request, 20_000));
    return success(await createVisit(await viewerOf(member), input), "Kunjungan dibuat.");
  });
}
