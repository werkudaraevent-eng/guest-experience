import { freeReviewSchema } from "@/lib/main-wam/foto-bebas";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { freeQueue, reviewFreePhoto } from "@/lib/server/main-wam/foto-bebas";
import { venueOf } from "@/lib/server/main-wam/foto-bebas-tempat";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ tempat: string }> };

/** GET: the photos of rides outside the app's list waiting at this place (panitia; 404 for anyone else). */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    apiOnlyFor(await requireMainWamApi({ readOnly: true }), "lapangan");
    return success(await freeQueue(venueOf((await params).tempat)), "");
  });
}

/** POST {id, status: "sah" | "ditolak", note?}: a panitia's decision on one photo → the queue again. */
export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "lapangan");
    checkOrigin(request);
    const venue = venueOf((await params).tempat);
    await limitPerPerson("foto-bebas-tinjau", context.viewer.id, 300);
    const input = validate(freeReviewSchema, await readJson(request, 1_000));
    return success(await reviewFreePhoto(context, venue, input), input.status === "sah" ? "Foto disetujui." : "Foto ditolak.");
  });
}
