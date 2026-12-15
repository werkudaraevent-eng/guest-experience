import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { PublicScreenDisplay } from "@/components/screen/Live";
import { wishFonts } from "@/components/wishing/font";
import { isSupabaseConfigured } from "@/lib/server/config";
import { screenFeed } from "@/lib/server/tv/event-screens";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Layar acara · Werkudara", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#000000" };

/** Layar acara (15 Des 2026): the event screen, showing the scene chosen in Admin TV > Layar acara. */
export default async function EventScreenPage({ params }: { params: Promise<{ slug: string }> }) {
  if (!isSupabaseConfigured()) notFound();
  const { slug } = await params;
  const screen = await screenFeed(slug).catch(() => null);
  if (!screen) notFound();
  return <div className={wishFonts}><PublicScreenDisplay slug={screen.slug} /></div>;
}
