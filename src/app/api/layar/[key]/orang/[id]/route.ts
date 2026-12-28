import { NextResponse } from "next/server";
import { z } from "zod";
import { ServiceError } from "@/lib/server/config";
import { handle } from "@/lib/server/http";
import { layarVoterPhoto, VOTER_PHOTO_CACHE } from "@/lib/server/main-wam/layar";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ key: string; id: string }> };

/** GET: a voter's profile photo for the Karaoke stage screen, a redirect to storage. No sign-in: the screen's own key; anything wrong is the same "not found". */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    const { key, id } = await params;
    const url = z.uuid().safeParse(id).success ? await layarVoterPhoto(key, id) : null;
    if (!url) throw new ServiceError(404, "Foto tidak ditemukan.");
    return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": VOTER_PHOTO_CACHE, "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" } });
  });
}
