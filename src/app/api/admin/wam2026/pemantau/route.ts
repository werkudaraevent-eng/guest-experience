import { requireApiAdmin } from "@/lib/server/admin-session";
import { handle, success } from "@/lib/server/http";
import { loadPemantau } from "@/lib/server/main-wam/admin/pemantau";

export const dynamic = "force-dynamic";

/** GET: everyone's points and everything they sent (Admin WAM 2026, Pemantau). */
export function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success(await loadPemantau());
  });
}
