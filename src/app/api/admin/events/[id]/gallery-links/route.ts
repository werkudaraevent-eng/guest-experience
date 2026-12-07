import { z } from "zod";
import { uploadLinkInput } from "@/lib/gallery-links";
import { createLink, listLinks } from "@/lib/server/gallery-links";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin, requireEventAccess } from "@/lib/server/admin-session";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    const id = validate(z.uuid(), (await params).id);
    await requireEventAccess(id);
    return success(await listLinks(id), "Tautan dimuat.");
  });
}

/** POST: make an upload link for this event. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = validate(z.uuid(), (await params).id);
    await requireEventAccess(id);
    return success(await createLink(id, validate(uploadLinkInput, await readJson(request, 2_000))), "Tautan unggah dibuat.");
  });
}
