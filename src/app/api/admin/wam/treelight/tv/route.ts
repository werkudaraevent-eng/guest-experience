import { NextResponse } from "next/server";
import { praWamTreeTvPhoto } from "@/lib/routes";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { handle } from "@/lib/server/http";
import { treeBoard } from "@/lib/server/pra-wam/tree-lighting";

export const dynamic = "force-dynamic";

/** GET (any admin): the TV board of Christmas Tree Lighting, live, asked every few seconds by the admin's own TV view. */
export async function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return NextResponse.json({ ok: true, data: await treeBoard(praWamTreeTvPhoto) }, { headers: { "Cache-Control": "no-store" } });
  });
}
