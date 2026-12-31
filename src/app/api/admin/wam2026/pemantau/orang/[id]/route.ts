import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { handle, success, validate } from "@/lib/server/http";
import { pemantauPerson } from "@/lib/server/main-wam/admin/pemantau";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** GET: every point of one person, and their games in the train. */
export function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    return success(await pemantauPerson(validate(z.uuid("Peserta tidak dikenali."), (await params).id)));
  });
}
