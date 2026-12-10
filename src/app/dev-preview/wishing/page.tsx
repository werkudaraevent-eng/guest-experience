import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { DemoCorner } from "@/components/wishing/Live";
import { wishFonts } from "@/components/wishing/font";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Wishing Corner · Werkudara Group", robots: { index: false } };
export const viewport: Viewport = { themeColor: "#2a0710", width: "device-width", initialScale: 1 };

/** Prototype (10 Dec 2026): the phone page of the Wishing Corner, kept in this browser. The wall: /dev-preview/wishing/wall. */
export default function DevWishingPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <div className={wishFonts}><DemoCorner /></div>;
}
