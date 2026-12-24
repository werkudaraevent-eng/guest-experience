import { tanyaSchema } from "@/lib/main-wam/tanya";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { tanyaWam } from "@/lib/server/ai/tugas/tanya-wam";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST {question, history}: Tanya AI (24 Dec 2026). One short question about WAM from the signed-in person, with at
 * most the last 2 turns while the sheet is open. The answer comes from read-only tools run as that person; nothing is
 * kept on the server but a rate-limit count. 503 with a sentence when AI is not set up or Admin WAM switched it off.
 */
export async function POST(request: Request) {
  return handle(async () => {
    // Saves nothing, so Mode demo may ask too (the demo refuses writes only).
    const context = await requireMainWamApi({ readOnly: true });
    checkOrigin(request);
    // A model call costs money: a few for each person, a bounded number for the network.
    await enforceRateLimit(request, "main-wam-tanya", 200);
    await enforceRateLimit(request, `main-wam-tanya:${context.viewer.id}`, 20);
    const input = validate(tanyaSchema, await readJson(request, 20_000));
    const result = await tanyaWam(context, input);
    if (!result.ok) throw new ServiceError(503, result.reason);
    return success({ answer: result.answer }, "Jawaban siap.");
  });
}
