import { wahanaControlSchema } from "@/lib/main-wam/wahana";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor } from "@/lib/server/main-wam/panitia/common";
import { approvedWahana, wahanaControl, wahanaControlView } from "@/lib/server/main-wam/wahana";

export const dynamic = "force-dynamic";

/** GET: every ride with its switch and the Wahana photos waiting for review, or with ?status=sah the approved photos (panitia). */
export async function GET(request: Request) {
  return handle(async () => {
    apiOnlyFor(await requireMainWamApi(), "lapangan");
    if (new URL(request.url).searchParams.get("status") === "sah") return success(await approvedWahana(), "");
    return success(await wahanaControlView(), "Kendali Wahana dimuat.");
  });
}

/** POST {action: "tinjau", submissionId, status: "sah" | "ditolak", note?}, {action: "batal", submissionId} or {action: "aktif", rideId, active} (panitia) → the screen again. */
export async function POST(request: Request) {
  return handle(async () => {
    apiOnlyFor(await requireMainWamApi(), "lapangan");
    checkOrigin(request);
    const input = validate(wahanaControlSchema, await readJson(request, 2_000));
    const message = input.action === "aktif" ? (input.active ? "Wahana dibuka." : "Wahana ditutup.") : input.action === "batal" ? "Persetujuan dibatalkan." : input.status === "sah" ? "Foto disetujui." : "Foto ditolak.";
    return success(await wahanaControl(input), message);
  });
}
