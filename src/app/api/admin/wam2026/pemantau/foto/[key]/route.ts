import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { handle } from "@/lib/server/http";
import { pemantauPhotos } from "@/lib/server/main-wam/admin/pemantau";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ key: string }> };

/** GET: one picture in full, a redirect to a short-lived storage address; 404 when there is none. */
export function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    const address = Object.values(await pemantauPhotos([decodeURIComponent((await params).key)], "besar"))[0];
    if (!address) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
    return NextResponse.redirect(address, { status: 302, headers: { "Cache-Control": "no-store" } });
  });
}
