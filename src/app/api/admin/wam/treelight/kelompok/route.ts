import { sessionGroupsSchema } from "@/lib/pra-wam/session-groups";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { saveSessionGroups, sessionGroups } from "@/lib/server/pra-wam/session-groups";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success(await sessionGroups(), "Siap.");
  });
}

/** PUT {sessionIds, announced, dresscode, album, groups}: the groups participants see in those sessions (any admin). */
export async function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(sessionGroupsSchema, await readJson(request, 300_000));
    await saveSessionGroups(input);
    return success(await sessionGroups(), input.announced ? "Kelompok disimpan dan diumumkan. Peserta melihatnya di detail sesi." : "Kelompok disimpan. Peserta belum melihat kelompoknya sampai diumumkan.");
  });
}
