import { NextResponse } from "next/server";
import { videoSlotOf, WRAPPED_VIDEO_PARTS, type WrappedVideoPart } from "@/lib/main-wam/wrapped";
import { ServiceError } from "@/lib/server/config";
import { handle } from "@/lib/server/http";
import { mayWatchWrappedVideo, wrappedVideoAddress } from "@/lib/server/main-wam/wrapped";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ part: string }> };

const notThere = () => new ServiceError(404, "Video tidak ditemukan.");

/**
 * GET ?v=: Wrapped's closing BOD video (video) or its cover (poster), ?slot=undangan the invitation's: a short-lived signed address of the private
 * storage, never cached by a shared cache. Only for whom Main WAM is on for and for Admin WAM (the card's preview);
 * anyone else, an unknown part, or an old or made-up `v`: 404, as if there were none.
 */
export async function GET(request: Request, { params }: Params) {
  return handle(async () => {
    const { part } = await params;
    if (!(WRAPPED_VIDEO_PARTS as readonly string[]).includes(part)) throw notThere();
    if (!(await mayWatchWrappedVideo())) throw notThere();
    const query = new URL(request.url).searchParams;
    const url = await wrappedVideoAddress(part as WrappedVideoPart, query.get("v"), videoSlotOf(query.get("slot"))).catch(() => { throw new ServiceError(503, "Video belum dapat dibuka. Coba lagi sebentar."); });
    if (!url) throw notThere();
    return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" } });
  });
}
