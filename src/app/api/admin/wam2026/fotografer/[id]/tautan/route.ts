import { z } from "zod";
import { newLinkSchema } from "@/lib/main-wam/fotografer/schema";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { newLinkFor, revoke } from "@/lib/server/main-wam/fotografer/admin";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };
const idOf = async ({ params }: Params) => validate(z.uuid("Fotografer tidak dikenali."), (await params).id);

/** POST {expiresAt?}: a new link. The old one stops at once; a revoked or expired photographer works again. The new link comes back once. */
export async function POST(request: Request, context: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { expiresAt } = validate(newLinkSchema, await readJson(request, 1_000));
    return success(await newLinkFor(await idOf(context), new URL(request.url).origin, expiresAt), "Tautan baru dibuat. Salin sekarang: tautan ini tidak ditampilkan lagi, dan tautan lama sudah tidak berlaku.");
  });
}

/** DELETE: revoke the link (the photographer can no longer upload; the photos stay). */
export async function DELETE(request: Request, context: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    await revoke(await idOf(context));
    return success(null, "Tautan dicabut.");
  });
}
