import { wahanaControlSchema } from "@/lib/main-wam/wahana";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor } from "@/lib/server/main-wam/panitia/common";
import { wahanaControl, wahanaControlView } from "@/lib/server/main-wam/wahana";

export const dynamic = "force-dynamic";

/** GET: every ride with its switch and the Wahana photos waiting for review (panitia). */
export async function GET() {
  return handle(async () => {
    apiOnlyFor(await requireMainWamApi(), "kelola");
    return success(await wahanaControlView(), "Kendali Wahana dimuat.");
  });
}

/** POST {action: "tinjau", submissionId, status: "sah" | "ditolak", note?} or {action: "aktif", rideId, active} (panitia) → the screen again. */
export async function POST(request: Request) {
  return handle(async () => {
    apiOnlyFor(await requireMainWamApi(), "kelola");
    checkOrigin(request);
    const input = validate(wahanaControlSchema, await readJson(request, 2_000));
    const message = input.action === "aktif" ? (input.active ? "Wahana diaktifkan." : "Wahana dinonaktifkan.") : input.status === "sah" ? "Foto sah." : "Foto ditolak.";
    return success(await wahanaControl(input), message);
  });
}
