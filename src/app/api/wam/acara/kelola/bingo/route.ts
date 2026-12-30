import { bingoGateSchema } from "@/lib/main-wam/bingo";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { bingoReview } from "@/lib/server/main-wam/bingo";
import { setBingoGate } from "@/lib/server/main-wam/bingo-buka";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";

export const dynamic = "force-dynamic";

/** GET: the Night Bingo photos waiting for review and the approved ones (panitia only; 404 for anyone else). */
export async function GET() {
  return handle(async () => {
    apiOnlyFor(await requireMainWamApi({ readOnly: true }), "lapangan");
    return success(await bingoReview(), "");
  });
}

/** POST {action: "buka" | "tutup"}: the panitia opens or closes the BNS game; answers what GET does. */
export async function POST(request: Request) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "lapangan");
    checkOrigin(request);
    await limitPerPerson("bingo-pintu", context.viewer.id, 60);
    const { action } = validate(bingoGateSchema, await readJson(request, 1_000));
    await setBingoGate(action, context.viewer.id);
    return success(await bingoReview(), action === "buka" ? "Game BNS dibuka." : "Game BNS ditutup.");
  });
}
