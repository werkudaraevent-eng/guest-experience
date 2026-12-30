import { bingoPhotoConfirmSchema } from "@/lib/main-wam/bingo";
import { checkOrigin, enforcePersonRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { confirmBingoPhoto } from "@/lib/server/main-wam/bingo";
import { requireGameApi } from "@/lib/server/main-wam/kunci";

export const dynamic = "force-dynamic";
/** The AI looks at the photo before the answer (25 seconds per provider at most). */
export const maxDuration = 60;

/** POST {cellId, size, key, token}: the photo is in storage; check it, save it as the next try, let the AI look. */
export async function POST(request: Request) {
  return handle(async () => {
    const context = await requireGameApi("night-bingo");
    checkOrigin(request);
    const input = validate(bingoPhotoConfirmSchema, await readJson(request, 1_000));
    // Per person, not per network: at the venue everyone shares one Wi-Fi address.
    await enforcePersonRateLimit("mw-bingo-foto-kirim", context.viewer.id, 60);
    const outcome = await confirmBingoPhoto(context, input);
    const message = outcome.status === "sah" ? "Kotak sah." : outcome.status === "ulangi" ? "Foto belum sesuai. Silakan kirim ulang." : "Foto dikirim untuk diperiksa panitia.";
    return success(outcome, message);
  });
}
