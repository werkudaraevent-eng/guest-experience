import { NextResponse } from "next/server";
import { sceneFileUrl } from "@/lib/server/tv/event-screens";

export const dynamic = "force-dynamic";

/** GET: a scene's video or picture (by the file's id), as a short-lived address in storage that answers in parts as a player asks. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string; sceneId: string }> }) {
  const { slug, sceneId } = await params;
  const url = await sceneFileUrl(slug, sceneId).catch(() => null);
  if (!url) return new NextResponse("Berkas tidak ditemukan.", { status: 404, headers: { "Cache-Control": "no-store" } });
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "private, max-age=3000" } });
}
