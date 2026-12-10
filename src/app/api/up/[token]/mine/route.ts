import { wishSchema } from "@/lib/up/album";
import { changeMyWish, myWish } from "@/lib/server/up/albums";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** GET: the wish this phone sent to the album (null: none yet). One wish per phone (10 Dec 2026). */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  return handle(async () => {
    const { token } = await params;
    return success(await myWish(token));
  });
}

/** PATCH: changes this phone's own wish (words, name, whether the name shows); the photo stays. */
export async function PATCH(request: Request, { params }: { params: Promise<{ token: string }> }) {
  return handle(async () => {
    checkOrigin(request);
    await enforceRateLimit(request, "up-wish", 1000);
    const { token } = await params;
    return success(await changeMyWish(token, validate(wishSchema, await readJson(request, 5_000))), "Harapan diperbarui.");
  });
}
