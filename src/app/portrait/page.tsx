import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { PortraitScreen } from "@/components/portrait/PortraitScreen";
import { portraitSource, portraitTurn } from "@/lib/portrait";

export const metadata: Metadata = { title: "Layar tegak · Werkudara", robots: { index: false } };
export const viewport: Viewport = { themeColor: "#000000" };

/** A screen of ours turned upright, for a TV standing on its side whose picture still comes landscape (11 Dec 2026). */
export default async function PortraitPage({ searchParams }: { searchParams: Promise<{ src?: string; rotate?: string }> }) {
  const params = await searchParams;
  const src = portraitSource(params.src);
  if (!src) notFound();
  return <PortraitScreen src={src} turn={portraitTurn(params.rotate)} />;
}
