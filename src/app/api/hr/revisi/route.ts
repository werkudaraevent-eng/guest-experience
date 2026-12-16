import { requestSchema } from "@/lib/hr/attendance";
import { checkOrigin, enforcePersonRateLimit, enforceRateLimit, handle, OFFICE_NETWORK_LIMIT, readJson, success, validate } from "@/lib/server/http";
import { createRequest } from "@/lib/server/hr/attendance";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";

/** POST: an employee asks Admin HR to fix one absen (forgotten, wrong time, wrong reason, or cancel). */
export async function POST(request: Request) {
  return handle(async () => {
    const member = await requireApiMember();
    checkOrigin(request);
    await enforceRateLimit(request, "hr-revisi", OFFICE_NETWORK_LIMIT);
    await enforcePersonRateLimit("hr-revisi", member.id, 30);
    const created = await createRequest(member, validate(requestSchema, await readJson(request, 2_000)));
    return success(created, "Revisi terkirim. Admin HR akan memeriksanya.");
  });
}
