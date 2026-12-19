import { KarbonCommitteeScreen } from "@/components/main-wam/panitia/KarbonCommitteeScreen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";
export const metadata = { title: "Jejak karbon peserta · WAM", robots: { index: false } };

export default async function KarbonCommitteePage() {
  const { viewer } = await requireMainWamPage("/wam2026/kelola/karbon");
  if (!viewer.roles.includes("panitia")) notFound();
  return <KarbonCommitteeScreen />;
}
