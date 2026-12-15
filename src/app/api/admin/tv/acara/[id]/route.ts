import { z } from "zod";
import { screenPatchSchema } from "@/lib/tv/event-screen";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { changeScreen, deleteScreen, screenById } from "@/lib/server/tv/event-screens";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** GET: one screen with its scenes. PATCH: what is live, auto mode, name, order. DELETE: the screen and its files. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => { await requireApiAdmin(); return success(await screenById(validate(z.uuid(), (await params).id)), "OK"); });
}
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = validate(z.uuid(), (await params).id);
    return success(await changeScreen(id, validate(screenPatchSchema, await readJson(request, 20_000))), "OK");
  });
}
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    await deleteScreen(validate(z.uuid(), (await params).id));
    return success({ ok: true }, "Layar dihapus.");
  });
}
