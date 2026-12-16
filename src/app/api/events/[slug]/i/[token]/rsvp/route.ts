import { rsvpSchema } from "@/lib/validation";
import { submitInvitationResponse } from "@/lib/server/responses";
import { checkOrigin, enforceAccountRateLimit, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ slug: string; token: string }> };

export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    checkOrigin(request);
    await enforceRateLimit(request, "invitation-rsvp", 200);
    const { slug, token } = await params;
    if (!/^[0-9a-f]{64}$/.test(token)) return Response.json({ ok: false, message: "Undangan tidak ditemukan." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    await enforceAccountRateLimit("invitation-rsvp", token, 15);
    const payload = validate(rsvpSchema, await readJson(request, 30_000));
    return success(await submitInvitationResponse(slug, token, payload), "Konfirmasi kehadiran tersimpan. Jawaban dapat diperbarui sampai batas RSVP.");
  });
}
