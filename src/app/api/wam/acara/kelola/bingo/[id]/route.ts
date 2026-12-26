import { bingoReviewSchema } from "@/lib/main-wam/bingo";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { reviewBingoSubmission } from "@/lib/server/main-wam/bingo";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** POST {action: "sah" | "ulangi" | "batal", reason?}: a panitia's decision on one Night Bingo photo. */
export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "lapangan");
    checkOrigin(request);
    const { id } = await params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ServiceError(404, "Foto ini sudah tidak ada.");
    await limitPerPerson("bingo-tinjau", context.viewer.id, 300);
    const input = validate(bingoReviewSchema, await readJson(request, 1_000));
    const result = await reviewBingoSubmission(context, id, input);
    return success(result, input.action === "sah" ? "Foto disahkan." : input.action === "ulangi" ? "Diminta ulangi." : "Persetujuan dibatalkan.");
  });
}
