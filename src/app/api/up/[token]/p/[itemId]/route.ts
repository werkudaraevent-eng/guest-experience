import { z } from "zod";
import { wallPhotoUrl } from "@/lib/server/up/albums";

export const dynamic = "force-dynamic";

/**
 * GET ?s=large|thumb: a shown item's picture, by a redirect to storage. The wall keeps this address while the item shows, so a
 * poll never reloads its pictures. Hidden, unknown or still uploading: 404.
 */
export async function GET(request: Request, { params }: { params: Promise<{ token: string; itemId: string }> }) {
  const { token, itemId } = await params;
  const size = new URL(request.url).searchParams.get("s") === "thumb" ? "thumb" : "large";
  if (!z.uuid().safeParse(itemId).success) return new Response(null, { status: 404 });
  const url = await wallPhotoUrl(token, itemId, size).catch(() => null);
  if (!url) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "private, max-age=1800" } });
}
