import { shirtSaveSchema } from "@/lib/pra-wam/shirt-size";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { saveShirtSize } from "@/lib/server/pra-wam/shirt-size";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";

/** PUT {size}: the person's own shirt size (Ukuran kaos, 17 Des 2026); choosing again replaces it. */
export async function PUT(request: Request) {
  return handle(async () => {
    const member = await requireApiMember();
    checkOrigin(request);
    await enforceRateLimit(request, `pra-wam-ukuran-kaos:${member.id}`, 30);
    const input = validate(shirtSaveSchema, await readJson(request, 1_000));
    await saveShirtSize(member, input.size);
    return success({ size: input.size }, `Ukuran ${input.size} tersimpan.`);
  });
}
