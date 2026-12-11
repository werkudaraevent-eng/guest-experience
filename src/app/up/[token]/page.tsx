import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { UploadPortal } from "@/components/gallery/UploadPortal";
import { AlbumClosed, AlbumCorner, PinGate } from "@/components/wishing/Live";
import { wishFonts } from "@/components/wishing/font";
import { isSupabaseConfigured } from "@/lib/server/config";
import { usableLink } from "@/lib/server/gallery-links";
import { isVisitLink, usableVisitLink } from "@/lib/server/hosting/gallery";
import { publicAlbum } from "@/lib/server/up/albums";
import { VISIT_PHOTOS_MOST } from "@/lib/hosting/gallery";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Unggah foto", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

/**
 * The public upload page: an album (/up/ctl, 10 Dec 2026, its address set in Admin Unggah foto), a gallery upload link or a
 * Hosting visit's photo link. No sign-in: the address is the key (an album may also ask for its PIN). Anything that cannot be
 * used is a plain 404.
 */
export default async function UploadPage({ params }: { params: Promise<{ token: string }> }) {
  if (!isSupabaseConfigured()) notFound();
  const { token } = await params;
  const album = await publicAlbum(token).catch(() => null);
  if (album) {
    const heading = { title: album.album.title, tagline: album.album.tagline };
    if (album.locked) return <div className={wishFonts}><PinGate slug={token} heading={heading} /></div>;
    if (album.album.mode === "photo") return <UploadPortal token={token} eventTitle={album.album.title} label={album.album.tagline || "Unggah foto"}
      problem={album.problem} remaining={album.remaining} waits={false} />;
    if (album.problem) return <div className={wishFonts}><AlbumClosed heading={heading} message={album.problem} /></div>;
    return <div className={wishFonts}><AlbumCorner slug={token} heading={heading} names={album.album.names} words={album.album.wishWords ?? null} feedback={!!album.album.feedback} /></div>;
  }
  if (await isVisitLink(token)) {
    const visit = await usableVisitLink(token).catch(() => null);
    if (!visit) notFound();
    return <UploadPortal token={token} eventTitle={visit.visit.title} label="Foto kunjungan" problem={visit.problem}
      remaining={VISIT_PHOTOS_MOST - visit.used} waits={false} toTv={visit.link.to_tv} />;
  }
  const found = await usableLink(token).catch(() => null);
  if (!found) notFound();
  return <UploadPortal token={token} eventTitle={found.eventTitle} label={found.link.label} problem={found.problem}
    remaining={found.link.max_photos === null ? null : found.link.max_photos - found.used} waits={!found.link.auto_publish && !found.link.to_tv} toTv={found.link.to_tv} />;
}
