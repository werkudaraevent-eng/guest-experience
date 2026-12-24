import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireHrUnlocked } from "@/lib/server/pra-wam/hr-lock";
import { swapPeople } from "@/lib/server/pra-wam/stay";

export const dynamic = "force-dynamic";
const schema = z.object({ employeeId: z.uuid("Pilih orang dari daftar."), otherId: z.uuid("Pilih orang dari daftar.") });

/** PUT {employeeId, otherId}: the two swap beds (one of them may be waiting). Admin + Data HR open. */
export async function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const unlock = await requireHrUnlocked();
    const { employeeId, otherId } = validate(schema, await readJson(request, 1_000));
    await swapPeople(unlock, employeeId, otherId);
    return success(null, "Ditukar.");
  });
}
