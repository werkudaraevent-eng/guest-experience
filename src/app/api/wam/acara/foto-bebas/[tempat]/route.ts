import { handle, success } from "@/lib/server/http";
import { freeView } from "@/lib/server/main-wam/foto-bebas";
import { requireGameApi } from "@/lib/server/main-wam/kunci";
import { venueOf } from "@/lib/server/main-wam/foto-bebas-tempat";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ tempat: string }> };

/** GET: the photos my kelompok sent of rides outside the app's list at this place (bns, jtp1). */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    const venue = venueOf((await params).tempat);
    const context = await requireGameApi(venue === "bns" ? "night-bingo" : "wahana");
    return success(await freeView(context, venue), "");
  });
}
