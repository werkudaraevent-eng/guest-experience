import { ServiceError } from "@/lib/server/config";
import { handle, success } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { limitPerson } from "@/lib/server/main-wam/modul/rate";
import { loadColleague } from "@/lib/server/main-wam/peserta/roommate";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/**
 * GET: one person's profile for Kartu tokoh, the same view as a roommate's (only the published answers). 401 without a
 * session; 404 for anyone without a card, not active, or unknown: one answer for all.
 */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    const context = await requireMainWamApi();
    const { id } = await params;
    await limitPerson("tokoh", context.viewer.id, 300);
    const view = await loadColleague(id);
    if (!view) throw new ServiceError(404, "Halaman tidak ditemukan.");
    return success({ view }, "Profil dimuat.");
  });
}
