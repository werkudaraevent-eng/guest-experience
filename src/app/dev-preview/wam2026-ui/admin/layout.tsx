import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DASAR_ADMIN_RUTE } from "@/components/wam2026-ui/layar/rute";
import { AdminShell } from "@/components/wam2026-ui/shell";
import { gerbangDummy } from "../gerbang";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Shell admin desktop dengan menu samping. Di produksi bergerbang (gerbang.ts). */
export default async function WamUiAdminLayout({ children }: { children: ReactNode }) {
  await gerbangDummy(DASAR_ADMIN_RUTE);
  return <AdminShell>{children}</AdminShell>;
}
