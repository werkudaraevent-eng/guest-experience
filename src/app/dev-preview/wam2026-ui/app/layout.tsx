import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DASAR_APP } from "@/components/wam2026-ui/layar/rute";
import { AppShell } from "@/components/wam2026-ui/shell";
import { gerbangDummy } from "../gerbang";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Shell HP tetap terpasang di layout; berpindah layar hanya mengganti isi. Di produksi bergerbang (gerbang.ts). */
export default async function WamUiAppLayout({ children }: { children: ReactNode }) {
  await gerbangDummy(DASAR_APP);
  return <AppShell>{children}</AppShell>;
}
