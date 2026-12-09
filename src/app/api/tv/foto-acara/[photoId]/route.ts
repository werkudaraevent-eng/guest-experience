import { z } from "zod";
import { ServiceError } from "@/lib/server/config";
import { handle } from "@/lib/server/http";
import { eventPhotoImage } from "@/lib/server/pra-wam/tv";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ photoId: string }> };

/**
 * GET: an event photo of the "Foto acara" template, for every TV (8 Dec 2026). Only a photo the template plays now is given
 * (marked for the TV, shown, in the last 14 days); the bytes come through this site, so storage stays private.
 */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    const { photoId } = await params;
    const image = z.uuid().safeParse(photoId).success ? await eventPhotoImage(photoId) : null;
    if (!image) throw new ServiceError(404, "Foto tidak ditemukan.");
    return new Response(Buffer.from(image.bytes), {
      headers: {
        "Content-Type": image.type || "image/webp", "Content-Length": String(image.bytes.byteLength), "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=86400", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow",
      },
    });
  });
}
