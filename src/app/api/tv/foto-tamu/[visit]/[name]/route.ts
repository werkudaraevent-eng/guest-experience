import { ServiceError } from "@/lib/server/config";
import { handle } from "@/lib/server/http";
import { visitPhotoImage } from "@/lib/server/hosting/photos";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ visit: string; name: string }> };

/**
 * GET: a photo of a visit's lobby TV card, for every TV (9 Dec 2026). The address names the visit and a random name of the photo
 * (both 36 characters of a random id), so it cannot be guessed, and only a photo kept under that visit is answered. The bytes come
 * through this site, so storage stays private. A photo never changes under its name, so it is kept a long time.
 */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    const { visit, name } = await params;
    const image = await visitPhotoImage(visit, name);
    if (!image) throw new ServiceError(404, "Foto tidak ditemukan.");
    return new Response(Buffer.from(image.bytes), {
      headers: {
        "Content-Type": image.type || "image/webp", "Content-Length": String(image.bytes.byteLength), "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=31536000, immutable", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow",
      },
    });
  });
}
