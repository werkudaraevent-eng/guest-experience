import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/components/wam2026-ui/shell";

export const dynamic = "force-dynamic";

/** Shell HP tetap terpasang di layout; berpindah layar hanya mengganti isi. Tertutup di produksi. */
export default function WamUiAppLayout({ children }: { children: ReactNode }) {
  if (process.env.VERCEL_ENV === "production") notFound();
  return <AppShell>{children}</AppShell>;
}
