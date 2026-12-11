import { askSchema } from "@/lib/pra-wam/tanya";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiMember } from "@/lib/server/pra-wam/session";
import { tanyaData } from "@/lib/server/ai/tugas/tanya-data";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

/**
 * POST: one question to the assistant about WAM data, with the turns before it (BoD only). The answer comes from
 * read-only tools run as the BoD themself. Nothing is kept on the server but a rate-limit count.
 */
export async function POST(request: Request) {
  return handle(async () => {
    const member = await requireApiMember();
    checkOrigin(request);
    if (!member.roles.includes("bod") && !member.roles.includes("admin")) throw new ServiceError(403, "Tanya data hanya untuk BoD.");
    // A model call costs money: a few for each person, a bounded number for the network.
    await enforceRateLimit(request, "pra-wam-tanya", 120);
    await enforceRateLimit(request, `pra-wam-tanya:${member.id}`, 25);
    const input = validate(askSchema, await readJson(request, 60_000));
    const result = await tanyaData(member, input);
    if (!result.ok) throw new ServiceError(503, result.reason);
    return success({ answer: result.answer, sources: result.sources }, "Jawaban siap.");
  });
}
