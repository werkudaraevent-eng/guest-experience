import { z } from "zod";
import { reviewSchema } from "@/lib/main-wam/misi/schema";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";
import { decidePanitiaMisi } from "@/lib/server/main-wam/panitia/misi-review";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** POST {status: "disetujui" | "ditolak", note}: a panitia's decision on one mission photo; answers the queue that is left. */
export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "lapangan", "misi");
    checkOrigin(request);
    const id = validate(z.uuid("Kiriman tidak dikenali."), (await params).id);
    await limitPerPerson("misi-tinjau", context.viewer.id, 300);
    const input = validate(reviewSchema, await readJson(request, 1_000));
    const items = await decidePanitiaMisi(context, id, input);
    return success({ items }, input.status === "disetujui" ? "Misi disetujui. Poin masuk." : "Misi ditolak. Peserta bisa kirim ulang.");
  });
}
