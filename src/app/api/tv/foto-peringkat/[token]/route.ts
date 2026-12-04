import { ServiceError } from "@/lib/server/config";
import { handle } from "@/lib/server/http";
import { rankPhotoImage } from "@/lib/server/pra-wam/tv";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ token: string }> };

/**
 * GET: the profile photo of someone on WLM's ranking, for every TV (2 Dec 2026). The address names a
 * mark of the person (20 hex), never their id, and only someone who is on the ranking the TVs play
 * now is given: the TV address is open, so this is no way to fetch anyone's photo. The bytes come
 * through this site, so storage stays private. A photo's address carries its version.
 */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    const { token } = await params;
    const image = /^[0-9a-f]{20}$/.test(token) ? await rankPhotoImage(token) : null;
    if (!image) throw new ServiceError(404, "Foto tidak ditemukan.");
    return new Response(Buffer.from(image.bytes), {
      headers: {
        "Content-Type": image.type, "Content-Length": String(image.bytes.byteLength), "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=86400", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow",
      },
    });
  });
}
