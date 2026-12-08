import { guestAnswerSchema, guestTokenSchema } from "@/lib/hosting/schemas";
import { answerInvitation, readInvitation } from "@/lib/server/hosting/invitation";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** GET: the invitation of the guest whose token it is (no sign-in: the token is the key). */
export async function GET(request: Request, context: { params: Promise<{ token: string }> }) {
  return handle(async () => {
    await enforceRateLimit(request, "hosting-tamu-baca", 120);
    return success(await readInvitation(validate(guestTokenSchema, (await context.params).token)));
  });
}

/** POST {kind: open} | {kind: rsvp, answer: ya|tidak} | {kind: food, food: {needs, allergy?, other?}}: what the guest answers. */
export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  return handle(async () => {
    checkOrigin(request);
    await enforceRateLimit(request, "hosting-tamu-isi", 60);
    const token = validate(guestTokenSchema, (await context.params).token);
    const input = validate(guestAnswerSchema, await readJson(request, 4_000));
    return success(await answerInvitation(token, input), input.kind === "open" ? "" : "Terima kasih, jawaban Anda tersimpan.");
  });
}
