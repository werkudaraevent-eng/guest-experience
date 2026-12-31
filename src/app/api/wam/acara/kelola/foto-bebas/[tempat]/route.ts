import { freeReviewSchema } from "@/lib/main-wam/foto-bebas";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { freeQueue, reviewFreePhoto } from "@/lib/server/main-wam/foto-bebas";
import { venueOf } from "@/lib/server/main-wam/foto-bebas-tempat";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ tempat: string }> };

/** GET: the photos of rides outside the app's list waiting at this place, or with ?status=sah the approved ones (panitia; 404 for anyone else). */
export async function GET(request: Request, { params }: Params) {
  return handle(async () => {
    apiOnlyFor(await requireMainWamApi({ readOnly: true }), "lapangan");
    return success(await freeQueue(venueOf((await params).tempat), new URL(request.url).searchParams.get("status") === "sah" ? "sah" : "ditinjau"), "");
  });
}

/** POST {id, status: "sah" | "ditolak" | "ditinjau", note?}: a panitia's decision on one photo ("ditinjau": the approval taken back) → the queue again. */
export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "lapangan");
    checkOrigin(request);
    const venue = venueOf((await params).tempat);
    await limitPerPerson("foto-bebas-tinjau", context.viewer.id, 300);
    const input = validate(freeReviewSchema, await readJson(request, 1_000));
    return success(await reviewFreePhoto(context, venue, input), input.status === "sah" ? "Foto disetujui." : input.status === "ditolak" ? "Foto ditolak." : "Persetujuan dibatalkan.");
  });
}
