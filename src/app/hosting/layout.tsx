import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { jakarta } from "@/components/hr/font";
import hr from "@/components/hr/hr.module.css";
import { LangProvider } from "@/components/hr/lang";
import { marcellus } from "@/components/tv/font";

/**
 * Journey Hosting (/hosting, 8 Dec 2026): the phone app for office visits, apart from WAM and WG People
 * but on the same employee account. Indonesian only, light only (the look of WG People).
 */
export const metadata: Metadata = {
  title: { default: "Hosting", template: "%s · Hosting" },
  description: "Isi kunjungan tamu ke kantor Werkudara, kirim undangan, dan beri tahu tim GA.",
  applicationName: "Hosting",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#1551A0", colorScheme: "light", viewportFit: "cover" };

export default function HostingLayout({ children }: { children: ReactNode }) {
  return <div id="wg-tema" className={`${jakarta.variable} ${marcellus.variable} ${hr.theme}`} data-tema="terang" lang="id"><LangProvider initial="id">{children}</LangProvider></div>;
}
