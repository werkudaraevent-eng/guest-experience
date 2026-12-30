import { isRecapGame, recapActionSchema, type RecapGame } from "@/lib/main-wam/rekap";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";
import { announceRecap, recapBoard, withdrawRecap } from "@/lib/server/main-wam/rekap";

export const dynamic = "force-dynamic";
/** After Umumkan the notification waits for the big screen, at most 15 seconds, before it goes to everyone. */
export const maxDuration = 60;

type Params = { params: Promise<{ game: string }> };
async function gameOf({ params }: Params): Promise<RecapGame> {
  const { game } = await params;
  if (!isRecapGame(game)) throw new ServiceError(404, "Game tidak ditemukan.");
  return game;
}

/** GET: every kelompok's result in one game and whether it can be announced (whoever runs the event; 404 for anyone else). */
export async function GET(_request: Request, context: Params) {
  return handle(async () => {
    apiOnlyFor(await requireMainWamApi({ readOnly: true }), "lapangan");
    return success(await recapBoard(await gameOf(context)), "");
  });
}

/** POST {action: "umumkan" | "tarik"}: tells the room how the game ended, or takes it back; answers what GET does. */
export async function POST(request: Request, context: Params) {
  return handle(async () => {
    const { viewer } = apiOnlyFor(await requireMainWamApi(), "lapangan");
    checkOrigin(request);
    await limitPerPerson("rekap", viewer.id, 30);
    const game = await gameOf(context);
    const { action } = validate(recapActionSchema, await readJson(request, 1_000));
    return action === "umumkan" ? success(await announceRecap(game, viewer.id), "Rekap diumumkan.") : success(await withdrawRecap(game), "Rekap ditarik kembali.");
  });
}
