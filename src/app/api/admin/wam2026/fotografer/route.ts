import { photographerSchema } from "@/lib/main-wam/fotografer/schema";
import { currentAdmin, requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { adminFotografer, createPhotographer } from "@/lib/server/main-wam/fotografer/admin";

export const dynamic = "force-dynamic";

/** GET: the photographers with their albums, counts and link state (the link itself is never kept). */
export async function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success(await adminFotografer(), "");
  });
}

/** POST {name, studio?, expiresAt?}: a new photographer; the upload link comes back once (only its hash is kept). */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(photographerSchema, await readJson(request, 2_000));
    const actor = await currentAdmin();
    return success(await createPhotographer(input, actor?.name ?? "Admin", new URL(request.url).origin), "Fotografer ditambahkan. Salin tautan unggahnya sekarang: tautan ini tidak ditampilkan lagi.");
  });
}
