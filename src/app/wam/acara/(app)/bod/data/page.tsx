import { notFound } from "next/navigation";
import { BodDataScreen } from "@/components/main-wam/bod/BodScreens";
import { groupStandings } from "@/lib/server/main-wam/klasemen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Data BOD · WAM", robots: { index: false } };

export default async function BodDataPage() {
  const { viewer } = await requireMainWamPage("/wam2026/bod/data");
  if (!viewer.roles.includes("bod")) notFound();
  return <BodDataScreen groups={await groupStandings().catch(() => [])} />;
}
