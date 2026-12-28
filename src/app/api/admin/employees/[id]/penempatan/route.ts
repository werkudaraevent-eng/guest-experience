import { z } from "zod";
import { employeePlacements } from "@/lib/server/employee-placements";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { handle, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** GET: where this person is still placed in WAM 2026, for the warning beside Nonaktif in Ubah karyawan. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    return success(await employeePlacements(validate(z.uuid(), (await params).id)), "Penempatan dimuat.");
  });
}
