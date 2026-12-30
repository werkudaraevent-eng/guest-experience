import { z } from "zod";
import { checkOrigin, handle, success, validate } from "@/lib/server/http";
import { requireGameApi } from "@/lib/server/main-wam/kunci";
import { claimWahanaSlot } from "@/lib/server/main-wam/wahana";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** POST: take a slot on a ride for 45 minutes (members of a kelompok; 409 when full, ridden, or at 3 rides) → the screen again. */
export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    const context = await requireGameApi("wahana");
    checkOrigin(request);
    const id = validate(z.uuid("Wahana tidak dikenali."), (await params).id);
    return success(await claimWahanaSlot(context, id), "Slot dipegang.");
  });
}
