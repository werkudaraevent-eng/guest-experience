import { notFound } from "next/navigation";
import { BodHomeScreen } from "@/components/main-wam/bod/BodScreens";
import { groupStandings } from "@/lib/server/main-wam/klasemen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Beranda BOD · WAM", robots: { index: false } };

export default async function BodHomePage() {
  const { viewer } = await requireMainWamPage("/wam2026/bod");
  if (!viewer.roles.includes("bod")) notFound();
  return <BodHomeScreen name={viewer.name} groups={await groupStandings().catch(() => [])} />;
}
