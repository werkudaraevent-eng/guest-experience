import { NextResponse } from "next/server";
import { z } from "zod";
import { SHEET_COUNT } from "@/lib/main-wam/momen/mosaic-stages";
import { ServiceError } from "@/lib/server/config";
import { handle, validate } from "@/lib/server/http";
import { requireModuleApi } from "@/lib/server/main-wam/gate";
import { mosaicSheet } from "@/lib/server/main-wam/momen/mosaic-items";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ n: string }> };

/**
 * GET ?v=<isi>: one sheet of the Mozaik, 100 small pictures in one JPEG. `v` names what the sheet holds (the manifest gives
 * it), so a phone keeps a sheet until its photos change and asks only for the one that did.
 */
export async function GET(request: Request, { params }: Params) {
  return handle(async () => {
    await requireModuleApi("mozaik");
    const sheet = validate(z.coerce.number().int().min(0).max(SHEET_COUNT - 1), (await params).n);
    const mark = validate(z.string().regex(/^[0-9a-f]{8,64}$/), new URL(request.url).searchParams.get("v"));
    const file = await mosaicSheet(sheet, mark);
    if (!file) throw new ServiceError(404, "Lembar Mozaik tidak ditemukan.");
    return new NextResponse(new Uint8Array(file), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=604800, immutable", Vary: "Cookie" } });
  });
}
