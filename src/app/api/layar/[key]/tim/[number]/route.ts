import { NextResponse } from "next/server";
import { ServiceError } from "@/lib/server/config";
import { handle } from "@/lib/server/http";
import { TEAM_PHOTO_CACHE } from "@/lib/server/main-wam/kelompok-foto";
import { layarTeamPhoto } from "@/lib/server/main-wam/layar";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ key: string; number: string }> };

/** GET: a kelompok's photo for a big screen, a redirect to storage. No sign-in: the screen's own key; anything wrong is the same "not found". */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    const { key, number } = await params;
    const url = /^\d{1,2}$/.test(number) ? await layarTeamPhoto(key, Number(number)) : null;
    if (!url) throw new ServiceError(404, "Foto tidak ditemukan.");
    return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": TEAM_PHOTO_CACHE, "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" } });
  });
}
