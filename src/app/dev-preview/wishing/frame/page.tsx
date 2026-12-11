import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SignedPhoto } from "@/components/wishing/SignedPhoto";

const SIGN = { title: "A Thousand Wishes", line: "Christmas Tree Lighting 2026" };
import { wishFonts } from "@/components/wishing/font";

export const metadata: Metadata = { title: "Bingkai foto CTL · Werkudara Group", robots: { index: false } };

/** Prototype (10 Dec 2026): the small Christmas signature on photos from /up/ctl, as a TV slide. Three photos: wide, upright, wide. */
export default function DevCtlFramePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <div className={wishFonts} style={{ minHeight: "100vh", background: "#120305", padding: "24px", display: "grid", gap: "24px", justifyItems: "center" }}>
    <div style={{ width: "min(1280px, 100%)" }}><SignedPhoto sign={SIGN} src="/panduan-ke-werkudara/assets/team-1280.webp" upload={{ path: "/up/ctl-foto", label: "Unggah fotomu" }} /></div>
    <div style={{ width: "min(1280px, 100%)" }}><SignedPhoto sign={SIGN} src="/panduan-ke-werkudara/assets/garden-960.webp" /></div>
    <div style={{ width: "min(1280px, 100%)" }}><SignedPhoto sign={SIGN} src="/panduan-ke-werkudara/assets/pendopo-1000.webp" /></div>
  </div>;
}
