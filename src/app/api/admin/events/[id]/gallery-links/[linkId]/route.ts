import { z } from "zod";
import { uploadLinkPatch } from "@/lib/gallery-links";
import { deleteLink, patchLink } from "@/lib/server/gallery-links";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin, requireEventAccess } from "@/lib/server/admin-session";

export const dynamic = "force-dynamic";

async function scope(request: Request, params: Promise<{ id: string; linkId: string }>) {
  await requireApiAdmin();
  checkOrigin(request);
  const { id, linkId } = await params;
  const eventId = validate(z.uuid(), id);
  await requireEventAccess(eventId);
  return { eventId, linkId: validate(z.uuid(), linkId) };
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string; linkId: string }> }) {
  return handle(async () => {
    const { eventId, linkId } = await scope(request, params);
    return success(await patchLink(eventId, linkId, validate(uploadLinkPatch, await readJson(request, 2_000))), "Tautan diperbarui.");
  });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string; linkId: string }> }) {
  return handle(async () => {
    const { eventId, linkId } = await scope(request, params);
    await deleteLink(eventId, linkId);
    return success(null, "Tautan dihapus.");
  });
}
