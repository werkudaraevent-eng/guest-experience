import { decodeFile, drawScaled, jpeg, PhotoProblem, release } from "@/components/main-wam/momen/upload/compress";
import { putFile, putProblem } from "@/components/pra-wam/photoUpload";
import { activeLang, t } from "@/lib/main-wam/i18n";
import { TEAM_PHOTO_ASPECT, TEAM_PHOTO_BYTES, TEAM_PHOTO_RULE } from "@/lib/main-wam/kelompok-foto";
import { centerCrop, fitSide } from "@/lib/main-wam/momen/image";

/*
 * The team photo made ready in the browser with Momen's own pipeline (decodeFile: upright, HEIC too; drawScaled:
 * sharp, flattened for JPEG): the middle 3:2, at most 1280 px wide, one JPEG within 450 KB. Then the same two-step
 * upload as the checklist and profile photos: the server agrees the key and size, the browser puts the file into
 * storage (with progress), the server checks and keeps it. Used by Kelompokku and by Admin WAM's Kelompok page.
 */

export async function prepareTeamPhoto(file: File): Promise<Blob> {
  const picture = await decodeFile(file);
  const canvases: HTMLCanvasElement[] = [];
  try {
    const crop = centerCrop(picture.width, picture.height, TEAM_PHOTO_ASPECT);
    if (!crop.width || !crop.height) throw new PhotoProblem(t(activeLang(), "srv.momen.unreadableFormat"));
    let best: Blob | null = null;
    for (const side of TEAM_PHOTO_RULE.sides) {
      const canvas = drawScaled(picture.source, crop, fitSide(crop.width, crop.height, side));
      canvases.push(canvas);
      for (const quality of TEAM_PHOTO_RULE.qualities) {
        best = await jpeg(canvas, quality);
        if (best.size <= TEAM_PHOTO_RULE.bytes) return best;
      }
    }
    if (!best || best.size > TEAM_PHOTO_BYTES) throw new PhotoProblem(t(activeLang(), "srv.momen.tooBig"));
    return best;
  } finally {
    picture.close();
    canvases.forEach(release);
  }
}

export type TeamPhotoTicket = { key: string; uploadUrl: string; token: string };

/**
 * Start, put, confirm. `start` and `confirm` are the caller's requests (participant or admin); `onProgress`
 * gets 0 to 1 while the file goes up. A storage refusal throws with plain words.
 */
export async function uploadTeamPhoto<T>(blob: Blob, start: (size: number) => Promise<TeamPhotoTicket>, confirm: (body: { key: string; token: string; size: number }) => Promise<T>, onProgress: (share: number) => void = () => undefined): Promise<T> {
  const ticket = await start(blob.size);
  const problem = putProblem(await putFile(ticket.uploadUrl, blob, "image/jpeg", share => onProgress(Math.min(share, 0.99))));
  if (problem) throw new PhotoProblem(problem);
  onProgress(1);
  return confirm({ key: ticket.key, token: ticket.token, size: blob.size });
}
