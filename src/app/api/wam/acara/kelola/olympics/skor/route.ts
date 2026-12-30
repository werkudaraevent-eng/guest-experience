import { boutSchema } from "@/lib/main-wam/nilai";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { saveBout } from "@/lib/server/main-wam/nilai";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";

export const dynamic = "force-dynamic";

/** PUT: one match as the phone at the court has it → that match as saved; 409 when another phone changed it since. */
export async function PUT(request: Request) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "lapangan");
    checkOrigin(request);
    const input = validate(boutSchema, await readJson(request, 2_000));
    await limitPerPerson("skor", context.viewer.id, 900);
    return success(await saveBout(context, input, new Date()), "Skor disimpan.");
  });
}
