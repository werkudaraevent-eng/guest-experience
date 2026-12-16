import { groupMovesSchema } from "@/lib/main-wam/admin/group-moves";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { moveGroupMembers } from "@/lib/server/main-wam/admin/groups";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";

export const dynamic = "force-dynamic";

/**
 * POST (K09, panitia): people move between kelompok, all or nothing; a koordinator who moves out leaves their kelompok without one.
 * Answers the whole list of kelompok again (the same function as Admin's, so the same rules).
 */
export async function POST(request: Request) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "kelola");
    checkOrigin(request);
    await limitPerPerson("kelompok", context.viewer.id, 120);
    const result = await moveGroupMembers(validate(groupMovesSchema, await readJson(request, 20_000)));
    return success(result, result.moved ? `${result.moved} orang dipindahkan.` : "Semuanya sudah di kelompok itu.");
  });
}
