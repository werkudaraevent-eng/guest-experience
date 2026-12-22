import { z } from "zod";
import { ServiceError } from "@/lib/server/config";
import { handle } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor } from "@/lib/server/main-wam/panitia/common";
import { choiceCsv } from "@/lib/server/main-wam/pilihan";
import { sameOriginRead } from "@/lib/server/pra-wam/hr-lock";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** GET: the choice's result as a .csv (who picked what, then who has not answered), panitia. */
export async function GET(request: Request, { params }: Params) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "kelola");
    sameOriginRead(request);
    const parsed = z.uuid().safeParse((await params).id);
    if (!parsed.success) throw new ServiceError(404, "Pilihan tidak ditemukan.");
    const file = await choiceCsv(context, parsed.data, new Date());
    return new Response(file.csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${file.filename}"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
