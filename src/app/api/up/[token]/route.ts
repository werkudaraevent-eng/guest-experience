import { uploadRequestSchema } from "@/lib/gallery";
import { albumUploadSchema } from "@/lib/up/album";
import { startLinkUpload } from "@/lib/server/gallery-links";
import { isVisitLink, startVisitUpload } from "@/lib/server/hosting/gallery";
import { isAlbum, startAlbumUpload } from "@/lib/server/up/albums";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** POST: start one photo upload through an album (/up/ctl), a gallery upload link or a Hosting visit's photo link (no sign-in; the address is the key). */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  return handle(async () => {
    checkOrigin(request);
    await enforceRateLimit(request, "gallery-link-upload", 1000);
    const { token } = await params;
    const body = await readJson(request, 5_000);
    if (await isAlbum(token)) return success(await startAlbumUpload(token, validate(albumUploadSchema, body)), "Unggahan disiapkan.");
    const input = validate(uploadRequestSchema, body);
    return success(await (await isVisitLink(token) ? startVisitUpload(token, input) : startLinkUpload(token, input)), "Unggahan disiapkan.");
  });
}
