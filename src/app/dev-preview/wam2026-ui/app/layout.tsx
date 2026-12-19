import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/wam2026-ui/shell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Shell HP tetap terpasang di layout; berpindah layar hanya mengganti isi. */
export default function WamUiAppLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
