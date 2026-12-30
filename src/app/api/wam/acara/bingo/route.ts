import { handle, success } from "@/lib/server/http";
import { bingoBoard } from "@/lib/server/main-wam/bingo";
import { requireGameApi } from "@/lib/server/main-wam/kunci";

export const dynamic = "force-dynamic";

/** GET: my kelompok's Night Bingo board (squares, their state, tries left). */
export async function GET() {
  return handle(async () => success(await bingoBoard(await requireGameApi("night-bingo", { readOnly: true })), ""));
}
