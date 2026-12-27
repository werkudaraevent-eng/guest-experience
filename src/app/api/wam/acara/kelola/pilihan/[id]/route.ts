import { z } from "zod";
import { choiceEditSchema, choiceManagePatchSchema } from "@/lib/main-wam/pilihan";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";
import { activateChoice, choiceResult, clearChoice, closeChoice, deactivateChoice, editChoice } from "@/lib/server/main-wam/pilihan";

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

/**
 * PATCH {action}: "tutup" (nobody can answer any more), "aktif" (the peserta see it; `notify` sends a
 * notification too, and `notified` says how many got it), "nonaktif" (hidden), "kosongkan" (every answer gone).
 */
export async function PATCH(request: Request, params: Params) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "kelola");
    checkOrigin(request);
    const id = await choiceId(params);
    const input = validate(choiceManagePatchSchema, await readJson(request, 1_000));
    await limitPerPerson("pilihan-ubah", context.viewer.id, 60);
    const now = new Date();
    switch (input.action) {
      case "tutup": return success({ result: await closeChoice(context, id, now) }, "Pilihan ditutup.");
      case "aktif": return success(await activateChoice(context, id, input.notify, now), "Pilihan aktif.");
      case "nonaktif": return success({ result: await deactivateChoice(context, id, now) }, "Pilihan nonaktif.");
      case "kosongkan": return success({ result: await clearChoice(context, id, now) }, "Jawaban dikosongkan.");
    }
  });
}

/** PUT {total, closesAt, options}: Atur kuota (panitia). */
export async function PUT(request: Request, params: Params) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "kelola");
    checkOrigin(request);
    const id = await choiceId(params);
    const input = validate(choiceEditSchema, await readJson(request, 10_000));
    await limitPerPerson("pilihan-ubah", context.viewer.id, 60);
    return success({ result: await editChoice(context, id, input, new Date()) }, "Kuota tersimpan.");
  });
}
