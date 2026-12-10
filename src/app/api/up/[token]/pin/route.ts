import { z } from "zod";
import { PIN } from "@/lib/up/album";
import { givePin } from "@/lib/server/up/albums";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** POST: the album's PIN; when right, this browser may send for twelve hours. Few tries per address and hour. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  return handle(async () => {
    checkOrigin(request);
    await enforceRateLimit(request, "up-pin", 20);
    const { token } = await params;
    const { pin } = validate(z.object({ pin: z.string().regex(PIN, "PIN 4 sampai 8 angka.") }), await readJson(request, 1_000));
    await givePin(token, pin);
    return success({ ok: true }, "PIN benar.");
  });
}
