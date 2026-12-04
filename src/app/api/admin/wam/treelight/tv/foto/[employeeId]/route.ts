import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { ServiceError } from "@/lib/server/config";
import { handle, validate } from "@/lib/server/http";
import { photoViewUrl } from "@/lib/server/pra-wam/photos";
import { treePhotoAllowed } from "@/lib/server/pra-wam/tree-lighting";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ employeeId: string }> };

/** GET (any admin): one person's photo for the admin's TV view, only someone in the draw and only while the spots are open. */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    const id = validate(z.uuid(), (await params).employeeId);
    if (!(await treePhotoAllowed(id))) throw new ServiceError(404, "Foto tidak ditemukan.");
    return NextResponse.redirect(await photoViewUrl(id), { status: 302, headers: { "Cache-Control": "private, max-age=600" } });
  });
}
