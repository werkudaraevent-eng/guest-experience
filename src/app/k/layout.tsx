import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { jakarta } from "@/components/hr/font";
import hr from "@/components/hr/hr.module.css";
import { marcellus } from "@/components/tv/font";

/** A guest's own invitation (/k/<token>, 8 Dec 2026): light, Indonesian, never indexed (the token is the key). */
export const metadata: Metadata = { title: "Undangan Werkudara", description: "Undangan kunjungan ke kantor Werkudara.", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#1551A0", colorScheme: "light", viewportFit: "cover" };

export default function GuestLayout({ children }: { children: ReactNode }) {
  return <div className={`${jakarta.variable} ${marcellus.variable} ${hr.theme}`} data-tema="terang" lang="id">{children}</div>;
}
