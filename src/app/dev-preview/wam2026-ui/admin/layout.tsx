import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/wam2026-ui/shell";

export const dynamic = "force-dynamic";

/** Shell admin desktop dengan menu samping. Tertutup di produksi. */
export default function WamUiAdminLayout({ children }: { children: ReactNode }) {
  if (process.env.VERCEL_ENV === "production") notFound();
  return <AdminShell>{children}</AdminShell>;
}
