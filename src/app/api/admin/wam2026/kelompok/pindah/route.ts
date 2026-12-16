import { groupMovesSchema } from "@/lib/main-wam/admin/group-moves";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { moveGroupMembers } from "@/lib/server/main-wam/admin/groups";

export const dynamic = "force-dynamic";

/**
 * POST Admin WAM 2026 → Kelompok {moves: [{employeeId, toGroupId}]}: people move between kelompok, all or
 * nothing (one person, many to one kelompok, or a swap of two). A koordinator who moves out leaves their
 * kelompok without one. Answers the whole list of kelompok again.
 */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(groupMovesSchema, await readJson(request, 20_000));
    const result = await moveGroupMembers(input);
    return success(result, result.moved ? `${result.moved} orang dipindahkan.` : "Semuanya sudah di kelompok itu.");
  });
}
