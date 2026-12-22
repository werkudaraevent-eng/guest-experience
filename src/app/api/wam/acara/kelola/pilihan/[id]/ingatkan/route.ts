import { z } from "zod";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, handle, success } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";
import { remindChoice } from "@/lib/server/main-wam/pilihan";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** POST: Ingatkan, a note to the people it reached who have not answered yet (panitia). */
export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "kelola");
    checkOrigin(request);
    const parsed = z.uuid().safeParse((await params).id);
    if (!parsed.success) throw new ServiceError(404, "Pilihan tidak ditemukan.");
    await limitPerPerson("pilihan-ingatkan", context.viewer.id, 10);
    const answer = await remindChoice(context, parsed.data, new Date());
    return success(answer, `Pengingat terkirim ke ${answer.count} orang.`);
  });
}
