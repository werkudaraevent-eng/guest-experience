import type { Metadata } from "next";
import type { ReactNode } from "react";
import { byJourney } from "@/lib/app-metadata";

export const metadata: Metadata = {
  title: { default: "Admin acara", template: "%s · Admin" },
  applicationName: "Admin Journey",
  robots: { index: false, follow: false },
  openGraph: { title: "Admin acara", siteName: byJourney("Admin"), type: "website", locale: "id_ID" },
};
export const dynamic = "force-dynamic";

// Authentication lives on protected pages, not this layout: login must remain reachable.
export default function AdminLayout({ children }: { children: ReactNode }) { return children; }
