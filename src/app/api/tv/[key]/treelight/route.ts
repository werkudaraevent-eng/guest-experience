import { NextResponse } from "next/server";
import { handle } from "@/lib/server/http";
import { tvApi } from "@/lib/routes";
import { screenForKey } from "@/lib/server/pra-wam/tv";
import { treeBoard } from "@/lib/server/pra-wam/tree-lighting";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ key: string }> };

/** GET (no sign-in, the TV's address): Christmas Tree Lighting for the board, asked every few seconds. */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    const { key } = await params;
    if (!(await screenForKey(key).catch(() => null))) return NextResponse.json({ ok: false, message: "TV tidak dikenal." }, { status: 404 });
    const board = await treeBoard(employeeId => tvApi.treePhoto(key, employeeId));
    return NextResponse.json({ ok: true, data: board }, { headers: { "Cache-Control": "no-store" } });
  });
}
