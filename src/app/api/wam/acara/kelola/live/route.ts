import { z } from "zod";
import { LAYAR_GAMES, LAYAR_TITLES } from "@/lib/main-wam/layar";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { setLiveGame } from "@/lib/server/main-wam/layar";
import { apiOnlyFor } from "@/lib/server/main-wam/panitia/common";

export const dynamic = "force-dynamic";

const schema = z.object({ game: z.enum(LAYAR_GAMES), on: z.boolean() }).strict();

/** PUT {game, on}: a game's Lihat live for participants, on or off (panitia) → the games that are on. */
export async function PUT(request: Request) {
  return handle(async () => {
    apiOnlyFor(await requireMainWamApi(), "kelola");
    checkOrigin(request);
    const { game, on } = validate(schema, await readJson(request, 1_000));
    return success({ games: await setLiveGame(game, on) }, `Lihat live ${LAYAR_TITLES[game]} ${on ? "dinyalakan" : "dimatikan"}.`);
  });
}
