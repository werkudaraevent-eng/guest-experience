import { wrappedVideoStartSchema } from "@/lib/main-wam/wrapped";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { startWrappedVideo } from "@/lib/server/main-wam/wrapped";

export const dynamic = "force-dynamic";

/** POST {slot?: wrapped|undangan, part: video|poster, mime, size, name}: where to upload Wrapped's closing BOD video (or the invitation's) or its cover, and the token to confirm it with. */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(wrappedVideoStartSchema, await readJson(request, 1_000));
    return success(await startWrappedVideo(input), "Siap diunggah.");
  });
}
