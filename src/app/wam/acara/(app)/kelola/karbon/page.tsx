import { notFound } from "next/navigation";
import { NavigatorCarbonScreen } from "@/components/main-wam/navigator/karbon/NavigatorCarbonScreen";
import { CarbonExtras } from "@/components/main-wam/panitia/CarbonExtras";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { loadNavigatorCarbon } from "@/lib/server/main-wam/navigator/carbon";
import { carbonExtraBoard } from "@/lib/server/main-wam/panitia/carbon-extra";

export const dynamic = "force-dynamic";
export const metadata = { title: "Jejak karbon peserta · WAM", robots: { index: false } };

/**
 * Kelola, Jejak karbon (24 Dec 2026): on top the extra meals, trips and waste the panitia write down for everyone
 * (29 Dec 2026), then the Navigator list from the saved entries, who has not filled it and a
 * way to add it for them (never over an entry that is there). Panitia and admin only.
 */
export default async function KarbonCommitteePage() {
  const context = await requireMainWamPage("/wam2026/kelola/karbon");
  const { roles } = context.viewer;
  if (!roles.includes("panitia") && !roles.includes("admin")) notFound();
  const [list, extras] = await Promise.all([
    loadNavigatorCarbon(context, new Date()).catch(() => null),
    carbonExtraBoard(context).catch(() => ({ rows: [], people: 0, storage: "error" as const })),
  ]);
  return <NavigatorCarbonScreen initial={list} top={<CarbonExtras initial={extras} canEdit={context.settings.modules.karbon} />} />;
}
