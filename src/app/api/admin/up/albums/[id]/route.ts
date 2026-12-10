import { z } from "zod";
import { albumPatchSchema } from "@/lib/up/album";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { deleteAlbum, updateAlbum } from "@/lib/server/up/albums";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** PATCH: change an album's settings (address, PIN, TV, signature…). DELETE: remove it with every item and file. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = validate(z.uuid(), (await params).id);
    return success(await updateAlbum(id, validate(albumPatchSchema, await readJson(request, 10_000))), "Album disimpan.");
  });
}
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    await deleteAlbum(validate(z.uuid(), (await params).id));
    return success({ ok: true }, "Album dihapus.");
  });
}
