import { lockInputSchema } from "@/lib/main-wam/kunci";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireActionApi } from "@/lib/server/main-wam/gate";
import { changeLock } from "@/lib/server/main-wam/kunci";

export const dynamic = "force-dynamic";

/** PUT {game, choice}: locks a game, opens it, or lets it follow its session; {game, latihan}: starts or ends its practice (Panitia WAM) → every lock as it stands. */
export async function PUT(request: Request) {
  return handle(async () => {
    const { viewer } = await requireActionApi("kelola");
    checkOrigin(request);
    const { locks, message } = await changeLock(validate(lockInputSchema, await readJson(request, 1_000)), viewer.id);
    return success({ locks }, message);
  });
}
