import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/wam2026-ui/shell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Shell admin desktop dengan menu samping. */
export default function WamUiAdminLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
