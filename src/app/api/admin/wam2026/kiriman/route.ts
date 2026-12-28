import { kirimanInputSchema } from "@/lib/main-wam/kiriman";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { adminActor } from "@/lib/server/main-wam/admin/common";
import { loadKiriman, saveKiriman } from "@/lib/server/main-wam/kiriman";

export const dynamic = "force-dynamic";

/** GET: every Kiriman spesial with their counts (a due scheduled one goes out first). */
export function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success(await loadKiriman());
  });
}

/** POST {action: simpan|kirim|uji|ingatkan, kind, ...}: save, send for real, test to the penguji, or remind. */
export function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(kirimanInputSchema, await readJson(request, 4_000));
    const { employeeId } = await adminActor();
    const message = await saveKiriman(input, employeeId);
    return success(await loadKiriman(), message);
  });
}
