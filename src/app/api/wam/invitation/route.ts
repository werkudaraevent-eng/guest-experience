import { rsvpSchema } from "@/lib/pra-wam/invitation";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { respondInvitation } from "@/lib/server/pra-wam/invitation";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";

/** POST: the person's answer to their own invitation ("hadir" or "izin"); answering again replaces it. */
export async function POST(request: Request) {
  return handle(async () => {
    const member = await requireApiMember();
    checkOrigin(request);
    await enforceRateLimit(request, `pra-wam-undangan:${member.id}`, 30);
    const input = validate(rsvpSchema, await readJson(request, 2_000));
    const status = await respondInvitation(member, input.sessionId, input.status);
    return success({ status }, status === "hadir" ? "Kehadiran terkonfirmasi." : "Tercatat berhalangan hadir.");
  });
}
