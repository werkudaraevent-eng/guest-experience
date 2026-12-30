import { freePhotoConfirmSchema } from "@/lib/main-wam/foto-bebas";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { confirmFreePhoto } from "@/lib/server/main-wam/foto-bebas";
import { venueOf } from "@/lib/server/main-wam/foto-bebas-tempat";
import { requireGameApi } from "@/lib/server/main-wam/kunci";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ tempat: string }> };

/** POST {name, size, key, token}: the photo is uploaded; check it and keep it for the panitia → my kelompok's photos again. */
export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    const venue = venueOf((await params).tempat);
    const context = await requireGameApi(venue === "bns" ? "night-bingo" : "wahana");
    checkOrigin(request);
    const input = validate(freePhotoConfirmSchema, await readJson(request, 2_000));
    return success(await confirmFreePhoto(context, venue, input), "Foto terkirim. Panitia akan memeriksanya.");
  });
}
