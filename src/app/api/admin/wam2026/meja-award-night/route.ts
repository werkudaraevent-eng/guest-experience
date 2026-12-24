import { awardInputSchema } from "@/lib/main-wam/award-seating";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { adminActor } from "@/lib/server/main-wam/admin/common";
import { loadAwardAdmin, saveAward } from "@/lib/server/main-wam/meja-award";

export const dynamic = "force-dynamic";

/** GET: Meja Award Night (tables, who sits where, guests without a table). */
export function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success(await loadAwardAdmin());
  });
}

/** POST {action: tambah-meja|ubah-meja|hapus-meja|pindah|lepas|bagikan, ...}: one change, then the whole plan again. */
export function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(awardInputSchema, await readJson(request, 2_000));
    const { employeeId } = await adminActor();
    const message = await saveAward(input, employeeId);
    return success(await loadAwardAdmin(), message);
  });
}
