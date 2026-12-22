import { handle, success } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { choicesForMe } from "@/lib/server/main-wam/pilihan";

export const dynamic = "force-dynamic";

/** GET: the choices that reached me (Pilihan peserta, 21c): open ones first, then the closed ones. */
export async function GET() {
  return handle(async () => {
    const context = await requireMainWamApi();
    return success(await choicesForMe(context, new Date()), "Pilihan dimuat.");
  });
}
