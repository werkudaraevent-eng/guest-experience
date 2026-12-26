import { isLayarGame } from "@/lib/main-wam/layar";
import { ServiceError } from "@/lib/server/config";
import { handle, success } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { layarView } from "@/lib/server/main-wam/layar";

export const dynamic = "force-dynamic";

/** GET: one game's live view for participants (Lihat live), the same as its big screen. */
export async function GET(_request: Request, { params }: { params: Promise<{ game: string }> }) {
  return handle(async () => {
    await requireMainWamApi();
    const { game } = await params;
    if (!isLayarGame(game)) throw new ServiceError(404, "Halaman tidak ditemukan.");
    return success(await layarView(game), "");
  });
}
