import { z } from "zod";
import { wahanaPhotoConfirmSchema } from "@/lib/main-wam/wahana";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireGameApi } from "@/lib/server/main-wam/kunci";
import { confirmWahanaPhoto } from "@/lib/server/main-wam/wahana";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** POST {key, token, size, riderId?}: the photo is uploaded; check it and keep it for the panitia's review → the screen again. */
export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    const context = await requireGameApi("wahana");
    checkOrigin(request);
    const id = validate(z.uuid("Wahana tidak dikenali."), (await params).id);
    const input = validate(wahanaPhotoConfirmSchema, await readJson(request, 2_000));
    return success(await confirmWahanaPhoto(context, id, input), "Foto terkirim. Panitia akan meninjau.");
  });
}
