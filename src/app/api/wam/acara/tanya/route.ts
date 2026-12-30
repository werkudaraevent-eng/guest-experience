import { tanyaSchema } from "@/lib/main-wam/tanya";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, enforcePersonRateLimit, enforceRateLimit, handle, OFFICE_NETWORK_LIMIT, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { tanyaWam } from "@/lib/server/ai/tugas/tanya-wam";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST {question, history}: Tanya AI (24 Dec 2026). One short question about WAM from the signed-in person, with at
 * most the last 2 turns while the sheet is open. The answer comes from read-only tools run as that person; the
 * question and answer are never kept on the server, only a rate-limit count and the numbers in moxy-usage.ts. 503 with
 * a sentence when AI is not set up or Admin WAM switched it off.
 */
export async function POST(request: Request) {
  return handle(async () => {
    // Saves nothing the person made, so Mode demo may ask too (the demo refuses writes only).
    const context = await requireMainWamApi({ readOnly: true });
    checkOrigin(request);
    // A model call costs money: a few for each person first, then a bounded number for the network (at the venue
    // everyone shares one Wi-Fi address, so it leaves room for about 100 people).
    await enforcePersonRateLimit("main-wam-tanya", context.viewer.id, 20);
    await enforceRateLimit(request, "main-wam-tanya", OFFICE_NETWORK_LIMIT);
    const input = validate(tanyaSchema, await readJson(request, 20_000));
    const result = await tanyaWam(context, input);
    if (!result.ok) throw new ServiceError(503, result.reason);
    return success({ answer: result.answer }, "Jawaban siap.");
  });
}
