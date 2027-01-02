import { NextResponse } from "next/server";
import { handle } from "@/lib/server/http";
import { labCollectAddress } from "@/lib/server/main-wam/ai-lab";
import { requireActionApi } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";

/** GET ?kelompok&id: one file of any kelompok: a five-minute signed address of the private storage. */
export async function GET(request: Request) {
  return handle(async () => {
    await requireActionApi("lapangan");
    const query = new URL(request.url).searchParams;
    const url = await labCollectAddress(query.get("kelompok") ?? "", query.get("id") ?? "");
    return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" } });
  });
}
