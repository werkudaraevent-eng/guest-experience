import { z } from "zod";
import { NextResponse } from "next/server";
import { ServiceError } from "@/lib/server/config";
import { handle } from "@/lib/server/http";
import { publicSong } from "@/lib/server/tv/songs";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** GET: a song for the lyrics player: its title, singer, lines with their times, length, and whether it has audio. */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    const { id } = await params;
    const song = z.uuid().safeParse(id).success ? await publicSong(id) : null;
    if (!song) throw new ServiceError(404, "Lagu tidak ditemukan.");
    return NextResponse.json({ ok: true, data: song, message: "Lagu dimuat." }, { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });
  });
}
