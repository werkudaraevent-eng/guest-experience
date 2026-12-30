import { z } from "zod";
import { wahanaPhotoStartSchema } from "@/lib/main-wam/wahana";
import { checkOrigin, enforcePersonRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { requireGameApi } from "@/lib/server/main-wam/kunci";
import { startWahanaPhoto } from "@/lib/server/main-wam/wahana";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** POST {size, riderId?}: where to upload the photo of a rider (me when left out) holding a slot on this ride, and its token. */
export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    const context = await requireGameApi("wahana");
    checkOrigin(request);
    const id = validate(z.uuid("Wahana tidak dikenali."), (await params).id);
    const input = validate(wahanaPhotoStartSchema, await readJson(request, 500));
    // Per person, not per network: at the venue everyone shares one Wi-Fi address.
    await enforcePersonRateLimit("mw-wahana-foto-unggah", context.viewer.id, 60);
    return success(await startWahanaPhoto(context, id, input), "Siap diunggah.");
  });
}
