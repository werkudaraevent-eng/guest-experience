import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { itemDownload } from "@/lib/server/up/albums";
import { handle, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** GET: the original photo, by a one-hour redirect to storage under a readable name. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; itemId: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    const { id, itemId } = await params;
    const url = await itemDownload(validate(z.uuid(), id), validate(z.uuid(), itemId));
    return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "no-store" } });
  });
}
