import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ScreenControl } from "@/components/screen/ScreenControl";

export const metadata: Metadata = { title: "Layar acara · operator", robots: { index: false } };

/** Prototype (15 Dec 2026): the event screen's operator panel, its scenes kept in this browser. */
export default function DevScreenControlPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <ScreenControl displayPath="/dev-preview/screen/display" />;
}
