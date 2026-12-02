import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { handle, validate } from "@/lib/server/http";
import { adminPhotoAddress } from "@/lib/server/main-wam/fotografer/admin";
import { parseVariant } from "@/lib/server/main-wam/fotografer/gallery";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ photoId: string }> };

/** GET ?ukuran=kecil|sedang|besar: a photo's file for the admin (hidden ones too), a redirect to a short-lived storage address. */
export async function GET(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    const id = validate(z.uuid("Foto tidak dikenali."), (await params).photoId);
    const address = await adminPhotoAddress(id, parseVariant(new URL(request.url).searchParams.get("ukuran")));
    return NextResponse.redirect(address, { status: 302, headers: { "Cache-Control": "private, no-store" } });
  });
}
