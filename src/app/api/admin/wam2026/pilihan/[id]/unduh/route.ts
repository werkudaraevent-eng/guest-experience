import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { ServiceError } from "@/lib/server/config";
import { handle } from "@/lib/server/http";
import { adminActor } from "@/lib/server/main-wam/admin/common";
import { choiceCsv } from "@/lib/server/main-wam/pilihan";
import { readMainWamSettings } from "@/lib/server/main-wam/settings";
import { sameOriginRead } from "@/lib/server/pra-wam/hr-lock";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** GET: who picked what, then who has not, as a .csv (for the kitchen or the vendor). */
export async function GET(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    sameOriginRead(request);
    const id = z.uuid().safeParse((await params).id);
    if (!id.success) throw new ServiceError(404, "Pilihan tidak ditemukan.");
    const [{ employeeId }, settings] = await Promise.all([adminActor(), readMainWamSettings()]);
    const file = await choiceCsv({ viewer: { id: employeeId }, settings }, id.data);
    return new Response(file.csv, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${file.filename}"`, "Cache-Control": "no-store" },
    });
  });
}
