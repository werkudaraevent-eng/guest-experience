import { z } from "zod";
import { wahanaPhotoConfirmSchema, wahanaSentText } from "@/lib/main-wam/wahana";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireGameApi } from "@/lib/server/main-wam/kunci";
import { confirmWahanaPhoto } from "@/lib/server/main-wam/wahana";

export const dynamic = "force-dynamic";
/** The AI looks at the photo before the answer. */
export const maxDuration = 60;
type Params = { params: Promise<{ id: string }> };

/** POST {key, token, size, riderId?}: the photo is uploaded; check it, keep it, let the AI look (a doubt waits for the panitia) → the screen again and what became of the photo. */
export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    const context = await requireGameApi("wahana");
    checkOrigin(request);
    const id = validate(z.uuid("Wahana tidak dikenali."), (await params).id);
    const input = validate(wahanaPhotoConfirmSchema, await readJson(request, 2_000));
    const view = await confirmWahanaPhoto(context, id, input);
    return success(view, wahanaSentText(view.sent));
  });
}
