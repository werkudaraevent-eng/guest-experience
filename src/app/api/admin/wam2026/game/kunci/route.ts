import { LOCK_DONE, LOCK_TITLES, lockInputSchema } from "@/lib/main-wam/kunci";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { setLock } from "@/lib/server/main-wam/kunci";

export const dynamic = "force-dynamic";

/** PUT {game, choice}: Kunci game from Admin, the same lock as the panitia's → every lock as it stands. */
export function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { game, choice } = validate(lockInputSchema, await readJson(request, 1_000));
    return success({ locks: await setLock(game, choice) }, `${LOCK_TITLES[game]} ${LOCK_DONE[choice]}.`);
  });
}
