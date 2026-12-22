import { z } from "zod";
import { choiceManagePatchSchema } from "@/lib/main-wam/pilihan";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";
import { choiceResult, closeChoice } from "@/lib/server/main-wam/pilihan";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };
const choiceId = async ({ params }: Params) => {
  const parsed = z.uuid().safeParse((await params).id);
  if (!parsed.success) throw new ServiceError(404, "Pilihan tidak ditemukan.");
  return parsed.data;
};

/** GET: one choice's result, with who picked what and who has not answered (panitia). */
export async function GET(_request: Request, params: Params) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "kelola");
    const id = await choiceId(params);
    const result = await choiceResult(context, id, new Date());
    if (!result) throw new ServiceError(404, "Pilihan tidak ditemukan.");
    return success({ result }, "Hasil pilihan dimuat.");
  });
}

/** PATCH {action: "tutup"}: close it now; nobody can answer any more (panitia). */
export async function PATCH(request: Request, params: Params) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "kelola");
    checkOrigin(request);
    const id = await choiceId(params);
    validate(choiceManagePatchSchema, await readJson(request, 1_000));
    await limitPerPerson("pilihan-ubah", context.viewer.id, 60);
    const result = await closeChoice(context, id, new Date());
    return success({ result }, "Pilihan ditutup.");
  });
}
