import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { albumItems } from "@/lib/server/up/albums";
import { handle, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** GET: an album's photos and wishes, newest first, hidden ones too. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    return success(await albumItems(validate(z.uuid(), (await params).id)), "OK");
  });
}
