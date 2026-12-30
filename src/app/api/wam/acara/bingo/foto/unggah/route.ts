import { bingoPhotoStartSchema } from "@/lib/main-wam/bingo";
import { checkOrigin, enforcePersonRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { startBingoPhoto } from "@/lib/server/main-wam/bingo";
import { requireGameApi } from "@/lib/server/main-wam/kunci";

export const dynamic = "force-dynamic";

/** POST {cellId, size}: where to upload a Bingo photo for my kelompok, and the token to send it with. */
export async function POST(request: Request) {
  return handle(async () => {
    const context = await requireGameApi("night-bingo");
    checkOrigin(request);
    const input = validate(bingoPhotoStartSchema, await readJson(request, 500));
    // Per person, not per network: at the venue everyone shares one Wi-Fi address.
    await enforcePersonRateLimit("mw-bingo-foto-unggah", context.viewer.id, 60);
    return success(await startBingoPhoto(context, input), "Siap diunggah.");
  });
}
