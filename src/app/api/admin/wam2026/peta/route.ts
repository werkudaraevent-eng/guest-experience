import { placeInputSchema } from "@/lib/main-wam/peta/schema";
import { currentAdmin, requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { adminPeta, createPlace } from "@/lib/server/main-wam/peta/admin";

export const dynamic = "force-dynamic";

/** GET: the places of the map, the centre point and where the data comes from. */
export async function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success(await adminPeta(), "");
  });
}

/** POST {name, category, lat, lng, address?, phone?, hours?, note?}: a new place; refused beyond 3 km from the centre. */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(placeInputSchema, await readJson(request, 4_000));
    const actor = await currentAdmin();
    return success(await createPlace(input, actor?.name ?? "Admin"), "Titik ditambahkan.");
  });
}
