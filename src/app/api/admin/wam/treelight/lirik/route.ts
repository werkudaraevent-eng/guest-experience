import { sessionSongsSchema } from "@/lib/pra-wam/session-songs";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { saveSessionSongs, sessionSongs } from "@/lib/server/pra-wam/session-songs";

export const dynamic = "force-dynamic";

/** GET: the songs and the sessions they show in (any admin). */
export async function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success(await sessionSongs(), "Siap.");
  });
}

/** PUT {sessionIds, songs}: participants read these songs in those sessions' detail (any admin). */
export async function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    await saveSessionSongs(validate(sessionSongsSchema, await readJson(request, 200_000)));
    return success(await sessionSongs(), "Lirik lagu disimpan. Peserta melihatnya di detail sesi.");
  });
}
