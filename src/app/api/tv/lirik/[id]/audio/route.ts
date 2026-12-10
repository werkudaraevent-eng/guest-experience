import { z } from "zod";
import { ServiceError } from "@/lib/server/config";
import { handle } from "@/lib/server/http";
import { songAudioAddress } from "@/lib/server/tv/songs";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/**
 * GET: a song's audio, for the lyrics player. Storage stays private: the answer sends the player on to a short-lived address
 * there (six hours), which answers in parts as an audio player asks.
 */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    const { id } = await params;
    const address = z.uuid().safeParse(id).success ? await songAudioAddress(id) : null;
    if (!address) throw new ServiceError(404, "Audio lagu tidak ditemukan.");
    return new Response(null, { status: 302, headers: { Location: address, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" } });
  });
}
