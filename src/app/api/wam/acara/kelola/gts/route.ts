import { gtsControlSchema } from "@/lib/main-wam/gts";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireActionApi } from "@/lib/server/main-wam/gate";
import { controlGts, loadGtsControl } from "@/lib/server/main-wam/gts";

export const dynamic = "force-dynamic";

/** GET: the Guess the Spot sessions with their slots and each kelompok's progress (panitia; anyone else: 404). */
export async function GET() {
  return handle(async () => {
    await requireActionApi("kelola");
    return success(await loadGtsControl(), "");
  });
}

/** PUT {id, action: "buka" | "tambah" | "tutup"}: Buka 1 jam, +15 menit, Tutup dan simpan (panitia). */
export async function PUT(request: Request) {
  return handle(async () => {
    await requireActionApi("kelola");
    checkOrigin(request);
    const input = validate(gtsControlSchema, await readJson(request, 500));
    const { view, message } = await controlGts(input);
    return success(view, message);
  });
}
