import { decodeFile, drawScaled, jpeg, PhotoProblem, release } from "@/components/main-wam/momen/upload/compress";
import { putFile, putProblem } from "@/components/pra-wam/photoUpload";
import { BINGO_PHOTO_BYTES, BINGO_PHOTO_RULE, type BingoBoardCell, type BingoSubmissionStatus } from "@/lib/main-wam/bingo";
import { activeLang, t } from "@/lib/main-wam/i18n";
import { fitSide } from "@/lib/main-wam/momen/image";
import { mainWamApi } from "@/lib/routes";
import { mwRequest } from "@/components/main-wam/peserta/request";

/*
 * A Night Bingo photo made ready in the browser with Momen's own pipeline (decodeFile: upright, HEIC too;
 * drawScaled: sharp), the whole frame at most 1600 px on its long side, one JPEG within 600 KB. Then the
 * same two steps as the team photo: the server agrees the key and size, the browser puts the file into
 * storage (with progress), the server checks it, saves it and lets the AI look.
 */

export async function prepareBingoPhoto(file: File): Promise<Blob> {
  const picture = await decodeFile(file);
  const canvases: HTMLCanvasElement[] = [];
  try {
    if (!picture.width || !picture.height) throw new PhotoProblem(t(activeLang(), "srv.momen.unreadableFormat"));
    const whole = { x: 0, y: 0, width: picture.width, height: picture.height };
    let best: Blob | null = null;
    for (const side of BINGO_PHOTO_RULE.sides) {
      const canvas = drawScaled(picture.source, whole, fitSide(picture.width, picture.height, side));
      canvases.push(canvas);
      for (const quality of BINGO_PHOTO_RULE.qualities) {
        best = await jpeg(canvas, quality);
        if (best.size <= BINGO_PHOTO_RULE.bytes) return best;
      }
    }
    if (!best || best.size > BINGO_PHOTO_BYTES) throw new PhotoProblem(t(activeLang(), "srv.momen.tooBig"));
    return best;
  } finally {
    picture.close();
    canvases.forEach(release);
  }
}

/** Start, put, send. `onProgress` gets 0 to 1 while the file goes up. A storage refusal throws with plain words. */
export async function sendBingoPhoto(cellId: string, blob: Blob, onProgress: (share: number) => void = () => undefined): Promise<{ cell: BingoBoardCell; status: BingoSubmissionStatus; message: string }> {
  const ticket = (await mwRequest<{ key: string; uploadUrl: string; token: string }>(mainWamApi.bingoPhotoStart, { method: "POST", json: { cellId, size: blob.size } })).data;
  const problem = putProblem(await putFile(ticket.uploadUrl, blob, "image/jpeg", share => onProgress(Math.min(share, 0.99))));
  if (problem) throw new PhotoProblem(problem);
  onProgress(1);
  const sent = await mwRequest<{ cell: BingoBoardCell; status: BingoSubmissionStatus }>(mainWamApi.bingoPhotoConfirm, { method: "POST", json: { cellId, size: blob.size, key: ticket.key, token: ticket.token } });
  return { ...sent.data, message: sent.message };
}
