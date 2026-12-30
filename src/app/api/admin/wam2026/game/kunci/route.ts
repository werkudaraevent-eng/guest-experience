import { lockInputSchema } from "@/lib/main-wam/kunci";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { changeLock } from "@/lib/server/main-wam/kunci";

export const dynamic = "force-dynamic";

/** PUT {game, choice} or {game, latihan}: Kunci game from Admin, the same lock as the panitia's → every lock as it stands. */
export function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { locks, message } = await changeLock(validate(lockInputSchema, await readJson(request, 1_000)), null);
    return success({ locks }, message);
  });
}
