import { wishOnlySchema } from "@/lib/up/album";
import { addWish } from "@/lib/server/up/albums";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** POST: a wish without a photo to an album that takes wishes; it shows on the wall at once. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  return handle(async () => {
    checkOrigin(request);
    await enforceRateLimit(request, "up-wish", 1500);
    const { token } = await params;
    return success(await addWish(token, validate(wishOnlySchema, await readJson(request, 5_000))), "Harapan terkirim.");
  });
}
