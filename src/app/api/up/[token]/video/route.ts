import { NextResponse } from "next/server";
import { wallVideoUrl } from "@/lib/server/up/albums";

export const dynamic = "force-dynamic";

/** GET: the album's wall video (11 Dec 2026), as a short-lived address in storage that answers in parts as a player asks. */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const url = await wallVideoUrl((await params).token).catch(() => null);
  if (!url) return new NextResponse("Video tidak ditemukan.", { status: 404, headers: { "Cache-Control": "no-store" } });
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "private, max-age=3000" } });
}
