import { handle, success } from "@/lib/server/http";
import { requireActionApi } from "@/lib/server/main-wam/gate";
import { fieldBoard } from "@/lib/server/main-wam/panitia/lapangan";

export const dynamic = "force-dynamic";

/** GET: the board behind the fifth tab (Navigator WAM and Panitia WAM; anyone else: 404). `?segar=1`: read again, right after a button. */
export async function GET(request: Request) {
  return handle(async () => {
    const context = await requireActionApi("lapangan");
    return success(await fieldBoard(context, new Date(), new URL(request.url).searchParams.has("segar")), "");
  });
}
