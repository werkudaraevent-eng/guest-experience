import { notFound } from "next/navigation";
import { NavigatorCarbonScreen } from "@/components/main-wam/navigator/karbon/NavigatorCarbonScreen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { loadNavigatorCarbon } from "@/lib/server/main-wam/navigator/carbon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Jejak karbon peserta · WAM", robots: { index: false } };

/**
 * Kelola, Jejak karbon peserta (24 Dec 2026): the Navigator list from the saved entries, who has not filled it and a
 * way to add it for them (never over an entry that is there). Panitia and admin only.
 */
export default async function KarbonCommitteePage() {
  const context = await requireMainWamPage("/wam2026/kelola/karbon");
  const { roles } = context.viewer;
  if (!roles.includes("panitia") && !roles.includes("admin")) notFound();
  const list = await loadNavigatorCarbon(context, new Date()).catch(() => null);
  return <NavigatorCarbonScreen initial={list} />;
}
