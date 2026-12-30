import { ballotSchema } from "@/lib/main-wam/vote";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireGameApi } from "@/lib/server/main-wam/kunci";
import { limitPerson } from "@/lib/server/main-wam/peserta/limit";
import { castBallot, voteForMe } from "@/lib/server/main-wam/vote";

export const dynamic = "force-dynamic";

/** GET: the open Vote umum session (else the next one, else none) as I see it, with my scores. */
export async function GET() {
  return handle(async () => {
    const context = await requireGameApi("vote");
    return success(await voteForMe(context, new Date()), "Vote dimuat.");
  });
}

/** POST {sessionId, scores: [{optionId, score}]}: my ballot, one per session, while it is open (replaces an earlier one). */
export async function POST(request: Request) {
  return handle(async () => {
    const context = await requireGameApi("vote");
    checkOrigin(request);
    const input = validate(ballotSchema, await readJson(request, 16_000));
    await limitPerson("vote-umum", context.viewer.id, 30);
    return success(await castBallot(context, input, new Date()), "Vote berhasil dikirim.");
  });
}
