import { z } from "zod";
import { finishLinkUpload } from "@/lib/server/gallery-links";
import { finishVisitUpload, isVisitLink } from "@/lib/server/hosting/gallery";
import { finishAlbumUpload, isAlbum } from "@/lib/server/up/albums";
import { checkOrigin, enforceRateLimit, handle, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** POST: after the three uploads, check them; the photo then waits for review or is shown, as the album or link says. Answers only its id. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string; photoId: string }> }) {
  return handle(async () => {
    checkOrigin(request);
    await enforceRateLimit(request, "gallery-link-complete", 3000);
    const { token, photoId } = await params;
    const id = validate(z.uuid(), photoId);
    const photo = await isAlbum(token) ? await finishAlbumUpload(token, id)
      : await isVisitLink(token) ? await finishVisitUpload(token, id) : await finishLinkUpload(token, id);
    return success({ id: photo.id, status: photo.status }, "Foto terunggah.");
  });
}
