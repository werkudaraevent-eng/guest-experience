import { notFound } from "next/navigation";
import { BodDataScreen, type BodCarbon } from "@/components/main-wam/bod/BodScreens";
import { SAMPLE_ADMIN_PARTICIPANTS } from "@/lib/main-wam/admin/sample-admin-v2";
import { loadAdminParticipants } from "@/lib/server/main-wam/admin-participants";
import { loadCarbonAdmin } from "@/lib/server/main-wam/admin/carbon";
import { demoOn } from "@/lib/server/main-wam/demo";
import { groupStandings } from "@/lib/server/main-wam/klasemen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Data BOD · WAM", robots: { index: false } };

/** Data BOD from what is saved (24 Dec 2026): Admin WAM's Peserta & MBTI list and Jejak karbon. Samples only in Mode demo. */
export default async function BodDataPage() {
  const { viewer } = await requireMainWamPage("/wam2026/bod/data");
  if (!viewer.roles.includes("bod")) notFound();
  const [groups, people, carbonData, demo] = await Promise.all([
    groupStandings().catch(() => []),
    loadAdminParticipants().catch(() => []),
    loadCarbonAdmin().catch(() => null),
    demoOn().catch(() => false),
  ]);
  const participants = people.length ? people : demo ? SAMPLE_ADMIN_PARTICIPANTS : [];
  const carbon: BodCarbon = carbonData?.total ? { kg: carbonData.total.kg, people: carbonData.participation?.total ?? participants.length } : null;
  return <BodDataScreen groups={groups} participants={participants} carbon={carbon} />;
}
