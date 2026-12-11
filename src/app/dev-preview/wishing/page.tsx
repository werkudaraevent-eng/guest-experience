import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { DemoCorner } from "@/components/wishing/Live";
import { wishFonts } from "@/components/wishing/font";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Wishing Corner · Werkudara Group", robots: { index: false } };
export const viewport: Viewport = { themeColor: "#2a0710", width: "device-width", initialScale: 1 };

/** Prototype (10 Dec 2026): the phone page of the Wishing Corner, kept in this browser. The wall: /dev-preview/wishing/wall. `?kata=3`: a word limit. */
export default async function DevWishingPage({ searchParams }: { searchParams: Promise<{ kata?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const words = Number((await searchParams).kata) || null;
  return <div className={wishFonts}><DemoCorner words={words} feedback /></div>;
}
