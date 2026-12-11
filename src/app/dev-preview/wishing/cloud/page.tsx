import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoCloud } from "@/components/wishing/Live";
import { wishFonts } from "@/components/wishing/font";

export const metadata: Metadata = { title: "Awan kata Wishing Wall", robots: { index: false } };

/** Prototype (11 Dec 2026): the Wishing Wall's last slide, the words written most, from the wishes in this browser. */
export default function DevCloudPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <div className={wishFonts}><DemoCloud /></div>;
}
