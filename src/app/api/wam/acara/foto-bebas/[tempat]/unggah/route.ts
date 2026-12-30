import { freePhotoStartSchema } from "@/lib/main-wam/foto-bebas";
import { checkOrigin, enforcePersonRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { startFreePhoto } from "@/lib/server/main-wam/foto-bebas";
import { venueOf } from "@/lib/server/main-wam/foto-bebas-tempat";
import { requireGameApi } from "@/lib/server/main-wam/kunci";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ tempat: string }> };

/** POST {name, size}: where to upload the photo of a ride outside the app's list, and its token. */
export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    const venue = venueOf((await params).tempat);
    const context = await requireGameApi(venue === "bns" ? "night-bingo" : "wahana");
    checkOrigin(request);
    const input = validate(freePhotoStartSchema, await readJson(request, 1_000));
    // Per person, not per network: at the venue everyone shares one Wi-Fi address.
    await enforcePersonRateLimit("mw-foto-bebas-unggah", context.viewer.id, 60);
    return success(await startFreePhoto(context, venue, input), "Siap diunggah.");
  });
}
