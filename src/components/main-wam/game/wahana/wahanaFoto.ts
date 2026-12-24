import { decodeFile, drawScaled, jpeg, PhotoProblem, release } from "@/components/main-wam/momen/upload/compress";
import { putFile, putProblem } from "@/components/pra-wam/photoUpload";
import { activeLang, t } from "@/lib/main-wam/i18n";
import { fitSide } from "@/lib/main-wam/momen/image";
import { WAHANA_PHOTO_BYTES, WAHANA_PHOTO_RULE } from "@/lib/main-wam/wahana";

/*
 * A ride photo made ready in the browser with Momen's own pipeline (decodeFile: upright, HEIC too; drawScaled:
 * sharp, flattened for JPEG): the whole frame, at most 1600 px on its long side, one JPEG within 600 KB. Then the
 * same two steps as the Foto kelompok: the server agrees the key and size, the browser puts the file into storage.
 */

export async function prepareWahanaPhoto(file: File): Promise<Blob> {
  const picture = await decodeFile(file);
  const canvases: HTMLCanvasElement[] = [];
  try {
    if (!picture.width || !picture.height) throw new PhotoProblem(t(activeLang(), "srv.momen.unreadableFormat"));
    const whole = { x: 0, y: 0, width: picture.width, height: picture.height };
    let best: Blob | null = null;
    for (const side of WAHANA_PHOTO_RULE.sides) {
      const canvas = drawScaled(picture.source, whole, fitSide(picture.width, picture.height, side));
      canvases.push(canvas);
      for (const quality of WAHANA_PHOTO_RULE.qualities) {
        best = await jpeg(canvas, quality);
        if (best.size <= WAHANA_PHOTO_RULE.bytes) return best;
      }
    }
    if (!best || best.size > WAHANA_PHOTO_BYTES) throw new PhotoProblem(t(activeLang(), "srv.momen.tooBig"));
    return best;
  } finally {
    picture.close();
    canvases.forEach(release);
  }
}

export type WahanaTicket = { key: string; uploadUrl: string; token: string };

/** Start, put, confirm; `onProgress` gets 0 to 1 while the file goes up. A storage refusal throws with plain words. */
export async function uploadWahanaPhoto<T>(blob: Blob, start: (size: number) => Promise<WahanaTicket>, confirm: (body: { key: string; token: string; size: number }) => Promise<T>, onProgress: (share: number) => void = () => undefined): Promise<T> {
  const ticket = await start(blob.size);
  const problem = putProblem(await putFile(ticket.uploadUrl, blob, "image/jpeg", share => onProgress(Math.min(share, 0.99))));
  if (problem) throw new PhotoProblem(problem);
  onProgress(1);
  return confirm({ key: ticket.key, token: ticket.token, size: blob.size });
}
