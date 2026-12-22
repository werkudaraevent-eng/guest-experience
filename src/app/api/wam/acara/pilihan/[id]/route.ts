import { z } from "zod";
import { choiceAnswerSchema } from "@/lib/main-wam/pilihan";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { limitPerson } from "@/lib/server/main-wam/peserta/limit";
import { answerChoice, choiceForMe } from "@/lib/server/main-wam/pilihan";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };
const choiceId = async ({ params }: Params) => {
  const parsed = z.uuid().safeParse((await params).id);
  if (!parsed.success) throw new ServiceError(404, "Pilihan tidak ditemukan.");
  return parsed.data;
};

/** GET: one choice as I see it (404 when it did not reach me). */
export async function GET(_request: Request, params: Params) {
  return handle(async () => {
    const context = await requireMainWamApi();
    const id = await choiceId(params);
    const choice = await choiceForMe(context, id, new Date());
    if (!choice) throw new ServiceError(404, "Pilihan tidak ditemukan.");
    return success({ choice }, "Pilihan dimuat.");
  });
}

/** POST {optionIds}: my answer, replacing an earlier one, while the choice is open. */
export async function POST(request: Request, params: Params) {
  return handle(async () => {
    const context = await requireMainWamApi();
    checkOrigin(request);
    const id = await choiceId(params);
    const input = validate(choiceAnswerSchema, await readJson(request, 2_000));
    await limitPerson("pilihan-jawab", context.viewer.id, 30);
    const choice = await answerChoice(context, id, input, new Date());
    return success({ choice }, "Pilihanmu tersimpan.");
  });
}
