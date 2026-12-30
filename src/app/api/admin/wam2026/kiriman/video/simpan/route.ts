import { wrappedVideoConfirmSchema } from "@/lib/main-wam/wrapped";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { confirmWrappedVideo } from "@/lib/server/main-wam/wrapped";

export const dynamic = "force-dynamic";

/** POST {slot?, part, mime, size, name, key, token}: the file is uploaded; check it and use it (the one it replaces is removed). */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(wrappedVideoConfirmSchema, await readJson(request, 2_000));
    return success(await confirmWrappedVideo(input), input.part === "poster" ? "Gambar sampul terpasang." : input.slot === "undangan" ? "Video undangan terpasang." : "Video penutup terpasang.");
  });
}
