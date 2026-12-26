import { gtsControlSchema } from "@/lib/main-wam/gts";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireActionApi } from "@/lib/server/main-wam/gate";
import { controlGts, loadGtsControl } from "@/lib/server/main-wam/gts";
import { recordOpening } from "@/lib/server/main-wam/panitia/pembuka";

export const dynamic = "force-dynamic";

/** GET: the Guess the Spot sessions with their slots and each kelompok's progress (panitia; anyone else: 404). */
export async function GET() {
  return handle(async () => {
    await requireActionApi("lapangan");
    return success(await loadGtsControl(), "");
  });
}

/** PUT {id, action: "buka" | "tambah" | "tutup"}: Buka 1 jam, +15 menit, Tutup dan simpan (panitia). */
export async function PUT(request: Request) {
  return handle(async () => {
    const { viewer } = await requireActionApi("lapangan");
    checkOrigin(request);
    const input = validate(gtsControlSchema, await readJson(request, 500));
    const now = new Date();
    const { view, message } = await controlGts(input, now);
    if (input.action === "buka") await recordOpening("guess-the-spot", input.id, viewer.id, now);
    return success(view, message);
  });
}
