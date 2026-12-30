import { NextResponse } from "next/server";
import { handle } from "@/lib/server/http";
import { labFileAddress } from "@/lib/server/main-wam/ai-lab";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { requirePasar } from "@/lib/server/main-wam/pasar";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** GET: one of my kelompok's files: a five-minute signed address of the private storage, never cached by a shared cache. */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    const context = await requireMainWamApi();
    await requirePasar(context);
    const url = await labFileAddress(context, (await params).id);
    return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" } });
  });
}
