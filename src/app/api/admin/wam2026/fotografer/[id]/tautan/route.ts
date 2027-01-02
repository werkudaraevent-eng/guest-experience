import { z } from "zod";
import { newLinkSchema } from "@/lib/main-wam/fotografer/schema";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { TEAM_ID } from "@/lib/main-wam/fotografer/album";
import { currentLink, newLinkFor, reopenTeam, revoke } from "@/lib/server/main-wam/fotografer/admin";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };
const idOf = async ({ params }: Params) => validate(z.uuid("Fotografer tidak dikenali."), (await params).id);

/** GET: the link the photographer has now, to copy again (never kept by a browser or a proxy). 409 when it is revoked, expired or from before links could be copied again. */
export async function GET(request: Request, context: Params) {
  return handle(async () => {
    await requireApiAdmin();
    return success(await currentLink(await idOf(context), new URL(request.url).origin), "Tautan dimuat.");
  });
}

/** POST {expiresAt?}: a new link. The old one stops at once; a revoked or expired photographer works again. For Tim WAM (no link): its uploads are on again. */
export async function POST(request: Request, context: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { expiresAt } = validate(newLinkSchema, await readJson(request, 1_000));
    const id = await idOf(context);
    if (id === TEAM_ID) { await reopenTeam(); return success(null, "Unggahan Tim WAM dibuka lagi."); }
    return success(await newLinkFor(id, new URL(request.url).origin, expiresAt), "Tautan baru dibuat. Tautan lama sudah tidak berlaku.");
  });
}

/** DELETE: revoke the link, or stop the uploads of Tim WAM (the photos stay). */
export async function DELETE(request: Request, context: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = await idOf(context);
    await revoke(id);
    return success(null, id === TEAM_ID ? "Unggahan Tim WAM dihentikan." : "Tautan dicabut.");
  });
}
