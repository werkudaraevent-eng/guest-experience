import { NextResponse } from "next/server";
import { z } from "zod";
import { ServiceError } from "@/lib/server/config";
import { handle, validate } from "@/lib/server/http";
import { photoViewUrl } from "@/lib/server/pra-wam/photos";
import { screenForKey } from "@/lib/server/pra-wam/tv";
import { treePhotoAllowed } from "@/lib/server/pra-wam/tree-lighting";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ key: string; employeeId: string }> };

/**
 * GET (no sign-in, the TV's address): one person's photo for Christmas Tree Lighting, only someone
 * in the draw and only while the spots are open; a redirect to a short-lived storage address.
 */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    const { key, employeeId } = await params;
    const id = validate(z.uuid(), employeeId);
    if (!(await screenForKey(key).catch(() => null)) || !(await treePhotoAllowed(id))) throw new ServiceError(404, "Foto tidak ditemukan.");
    return NextResponse.redirect(await photoViewUrl(id), { status: 302, headers: { "Cache-Control": "private, max-age=600" } });
  });
}
