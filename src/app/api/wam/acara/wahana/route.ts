import { handle, success } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { wahanaView } from "@/lib/server/main-wam/wahana";

export const dynamic = "force-dynamic";

/** GET: Wahana Jatim Park 1 as I see it (rides, my kelompok's slots and photos), for a refresh in place. */
export async function GET() {
  return handle(async () => {
    const context = await requireMainWamApi();
    return success(await wahanaView(context), "Wahana dimuat.");
  });
}
