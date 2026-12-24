import { handle, success } from "@/lib/server/http";
import { bingoBoard } from "@/lib/server/main-wam/bingo";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";

/** GET: my kelompok's Night Bingo board (squares, their state, tries left). */
export async function GET() {
  return handle(async () => success(await bingoBoard(await requireMainWamApi({ readOnly: true })), ""));
}
