import { bingoPhotoStartSchema } from "@/lib/main-wam/bingo";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { startBingoPhoto } from "@/lib/server/main-wam/bingo";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";

/** POST {cellId, size}: where to upload a Bingo photo for my kelompok, and the token to send it with. */
export async function POST(request: Request) {
  return handle(async () => {
    const context = await requireMainWamApi();
    checkOrigin(request);
    const input = validate(bingoPhotoStartSchema, await readJson(request, 500));
    await enforceRateLimit(request, "mw-bingo-foto-unggah", 60);
    return success(await startBingoPhoto(context, input), "Siap diunggah.");
  });
}
