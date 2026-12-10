import { z } from "zod";
import { faceUploadSchema } from "@/lib/pra-wam/attendance";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { startFacePhoto } from "@/lib/server/pra-wam/face-check-in";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** POST {token, mime, size}: step two, where the browser puts the photo (private storage). */
export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    const member = await requireApiMember();
    checkOrigin(request);
    // A room signs in from one network address (11 Dec 2026: about 75 people check in at once at the office), so the network
    // gets a wide limit and each person their own small one, as Pra WAM login does.
    await enforceRateLimit(request, `pra-wam-face-photo:${member.id}`, 30);
    await enforceRateLimit(request, "pra-wam-face-photo", 900);
    const sessionId = validate(z.uuid(), (await params).id);
    return success(await startFacePhoto(sessionId, member, validate(faceUploadSchema, await readJson(request, 1_000))), "Siap mengunggah.");
  });
}
