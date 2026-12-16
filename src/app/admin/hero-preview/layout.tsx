import type { ReactNode } from "react";
import { requireAdminPage } from "@/lib/server/admin-session";

export const dynamic = "force-dynamic";

export default async function HeroPreviewLayout({ children }: { children: ReactNode }) {
  await requireAdminPage();
  return children;
}
