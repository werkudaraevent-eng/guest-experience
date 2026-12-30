import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, success } from "@/lib/server/http";
import { adminActor } from "@/lib/server/main-wam/admin/common";
import { resetUji, ujiResetState } from "@/lib/server/main-wam/reset-uji";

export const dynamic = "force-dynamic";

/** GET: what Reset hasil uji would clear now. */
export function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success(await ujiResetState());
  });
}

/** POST: clear every test result of WAM 2026 (mode uji only); answers what is left. */
export function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { employeeId } = await adminActor();
    return success(await resetUji(employeeId), "Hasil uji sudah bersih. Tutup lalu buka lagi aplikasi di HP sebelum menguji.");
  });
}
