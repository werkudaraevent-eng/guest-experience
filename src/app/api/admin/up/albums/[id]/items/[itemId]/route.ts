import { z } from "zod";
import { itemPatchSchema } from "@/lib/up/album";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { changeItem, removeItem } from "@/lib/server/up/albums";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** PATCH {hidden?, onTv?}: hide an item from the wall and the TV at once, or show it again; put its photo on the TV. DELETE: remove it and its files. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string; itemId: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { id, itemId } = await params;
    return success(await changeItem(validate(z.uuid(), id), validate(z.uuid(), itemId), validate(itemPatchSchema, await readJson(request, 1_000))), "Disimpan.");
  });
}
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string; itemId: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { id, itemId } = await params;
    await removeItem(validate(z.uuid(), id), validate(z.uuid(), itemId));
    return success({ ok: true }, "Kiriman dihapus.");
  });
}
