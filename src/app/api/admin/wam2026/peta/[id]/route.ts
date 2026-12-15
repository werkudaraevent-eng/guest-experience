import { placeUpdateSchema } from "@/lib/main-wam/peta/schema";
import { currentAdmin, requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { updatePlace } from "@/lib/server/main-wam/peta/admin";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** PATCH {name?, category?, lat?, lng?, address?, phone?, hours?, note?, active?}: change one place, or show or hide it for participants. */
export async function PATCH(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { id } = await params;
    const input = validate(placeUpdateSchema, await readJson(request, 4_000));
    const actor = await currentAdmin();
    return success(await updatePlace(id, input, actor?.name ?? "Admin"), "Titik tersimpan.");
  });
}
