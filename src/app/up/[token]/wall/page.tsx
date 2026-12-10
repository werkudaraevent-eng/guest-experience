import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { AlbumWall } from "@/components/wishing/Live";
import { wishFonts } from "@/components/wishing/font";
import { upAlbumPath } from "@/lib/routes";
import { siteUrl } from "@/lib/site-url";
import { isSupabaseConfigured } from "@/lib/server/config";
import { publicAlbum } from "@/lib/server/up/albums";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Wishing Wall · Werkudara Group", robots: { index: false, follow: false } };

/**
 * An album's live wall for the main screen (/up/ctl/wall, 10 Dec 2026): the newest wishes and photos as cards, a new one at
 * the front within seconds; before the first, an invitation with the album's QR. Only what is not hidden shows.
 */
export default async function AlbumWallPage({ params }: { params: Promise<{ token: string }> }) {
  if (!isSupabaseConfigured()) notFound();
  const { token } = await params;
  const album = await publicAlbum(token).catch(() => null);
  if (!album) notFound();
  const url = new URL(upAlbumPath(album.album.slug), siteUrl().origin).toString();
  const qr = await QRCode.toString(url, { type: "svg", margin: 0, color: { dark: "#2a0710", light: "#00000000" } });
  return <div className={wishFonts}>
    <AlbumWall slug={album.album.slug} heading={{ title: album.album.title, tagline: album.album.tagline }} qr={qr} address={url.replace(/^https?:\/\//, "")} />
  </div>;
}
