import { centerInputSchema } from "@/lib/main-wam/peta/schema";
import { currentAdmin, requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { setCenter } from "@/lib/server/main-wam/peta/admin";

export const dynamic = "force-dynamic";

/** PUT {name, lat, lng}: replace the centre point of the map (the hotel). The radius stays 3 km. */
export async function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(centerInputSchema, await readJson(request, 2_000));
    const actor = await currentAdmin();
    return success(await setCenter(input, actor?.name ?? "Admin"), "Titik pusat tersimpan.");
  });
}
