import { NextResponse } from "next/server";
import { ServiceError } from "@/lib/server/config";
import { handle } from "@/lib/server/http";
import { bingoPhotoAddress } from "@/lib/server/main-wam/bingo";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor } from "@/lib/server/main-wam/panitia/common";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** GET: one Night Bingo photo for the panitia: a short-lived signed address (5 minutes). */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    apiOnlyFor(await requireMainWamApi({ readOnly: true }), "lapangan");
    const { id } = await params;
    const url = await bingoPhotoAddress(id);
    if (!url) throw new ServiceError(404, "Foto tidak ditemukan.");
    return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" } });
  });
}
