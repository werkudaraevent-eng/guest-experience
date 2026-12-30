import { LOCK_DONE, LOCK_TITLES, lockInputSchema } from "@/lib/main-wam/kunci";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireActionApi } from "@/lib/server/main-wam/gate";
import { setLock } from "@/lib/server/main-wam/kunci";

export const dynamic = "force-dynamic";

/** PUT {game, choice}: locks a game, opens it, or lets it follow its session (Panitia WAM) → every lock as it stands. */
export async function PUT(request: Request) {
  return handle(async () => {
    await requireActionApi("kelola");
    checkOrigin(request);
    const { game, choice } = validate(lockInputSchema, await readJson(request, 1_000));
    return success({ locks: await setLock(game, choice) }, `${LOCK_TITLES[game]} ${LOCK_DONE[choice]}.`);
  });
}
