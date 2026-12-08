import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UploadPortal } from "@/components/gallery/UploadPortal";
import { isSupabaseConfigured } from "@/lib/server/config";
import { usableLink } from "@/lib/server/gallery-links";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Unggah foto", robots: { index: false, follow: false }, referrer: "no-referrer" };

/** The public upload page behind a gallery upload link: no sign-in, the link in the address is the secret. Any link that cannot be used is a plain 404. */
export default async function UploadPage({ params }: { params: Promise<{ token: string }> }) {
  if (!isSupabaseConfigured()) notFound();
  const { token } = await params;
  const found = await usableLink(token).catch(() => null);
  if (!found) notFound();
  return <UploadPortal token={token} eventTitle={found.eventTitle} label={found.link.label} problem={found.problem}
    remaining={found.link.max_photos === null ? null : found.link.max_photos - found.used} waits={!found.link.auto_publish && !found.link.to_tv} toTv={found.link.to_tv} />;
}
