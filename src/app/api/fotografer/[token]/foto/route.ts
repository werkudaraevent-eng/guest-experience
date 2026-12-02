import { ALBUM_KEY_PATTERN } from "@/lib/main-wam/fotografer/album";
import { ServiceError } from "@/lib/server/config";
import { handle, success } from "@/lib/server/http";
import { authorizeLink, ownPhotos } from "@/lib/server/main-wam/fotografer/portal";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ token: string }> };

/**
 * GET ?album=<key>&sebelum=<cursor "f~…">: the photographer's own photos, newest capture first (60 a page); the first page carries
 * the total. A wrong, expired or revoked link is 404 "Tautan tidak berlaku." (the same for every reason).
 */
export async function GET(request: Request, { params }: Params) {
  return handle(async () => {
    const photographer = await authorizeLink(request, (await params).token);
    const search = new URL(request.url).searchParams;
    const album = search.get("album");
    if (album && !ALBUM_KEY_PATTERN.test(album)) throw new ServiceError(422, "Album tidak dikenali. Pilih albumnya lagi.");
    return success(await ownPhotos(photographer, { album, before: search.get("sebelum") }), "Foto dimuat.");
  });
}
