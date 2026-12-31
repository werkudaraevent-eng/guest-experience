import { judgementSchema } from "@/lib/main-wam/admin/pemantau";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { judgePemantau } from "@/lib/server/main-wam/admin/pemantau";

export const dynamic = "force-dynamic";

/** POST {key, as: "wajar" | "spam" | "ai"}: the panitia's word about one post; its points follow. */
export function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(judgementSchema, await readJson(request, 1_000));
    await judgePemantau(input);
    return success(null, input.as === "wajar" ? "Poin postingan dikembalikan." : "Poin postingan ditahan.");
  });
}
