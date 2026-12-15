import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ScreenDisplay } from "@/components/screen/ScreenDisplay";
import { wishFonts } from "@/components/wishing/font";

export const metadata: Metadata = { title: "Layar acara", robots: { index: false } };

/** Prototype (15 Dec 2026): the event screen itself, showing the scene the operator made live. */
export default function DevScreenDisplayPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <div className={wishFonts}><ScreenDisplay /></div>;
}
