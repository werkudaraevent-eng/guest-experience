import { NextResponse } from "next/server";
import { ServiceError } from "@/lib/server/config";
import { handle } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { TEAM_PHOTO_CACHE, teamPhotoAddress } from "@/lib/server/main-wam/kelompok-foto";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ groupId: string }> };

/** GET: a kelompok's photo once the kelompok are published, for someone Main WAM is on for: a signed address, reused by the browser while it surely works (its `v` changes with the photo). */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    const { settings } = await requireMainWamApi();
    if (!settings.groupsPublished) throw new ServiceError(404, "Foto tidak ditemukan.");
    const { groupId } = await params;
    const url = await teamPhotoAddress(groupId);
    if (!url) throw new ServiceError(404, "Foto tidak ditemukan.");
    return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": TEAM_PHOTO_CACHE, "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" } });
  });
}
