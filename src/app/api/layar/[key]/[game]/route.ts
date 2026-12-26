import { NextResponse } from "next/server";
import { ServiceError } from "@/lib/server/config";
import { handle } from "@/lib/server/http";
import { layarScreen } from "@/lib/server/main-wam/layar";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ key: string; game: string }> };

const HEADERS = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" };

/** GET: a game's big screen. No sign-in: the key in the address is the secret, and anything wrong with it is the same "not found". */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    const { key, game } = await params;
    const view = await layarScreen(key, game);
    if (!view) throw new ServiceError(404, "Tautan layar ini tidak berlaku.");
    return NextResponse.json({ ok: true, data: view }, { headers: HEADERS });
  });
}
