import { notFound } from "next/navigation";
import admin from "@/components/admin/admin.module.css";
import { marcellus } from "@/components/tv/font";
import { GuestsPage } from "@/components/hosting-admin/GuestsPage";
import { HostingAdminNav } from "@/components/hosting-admin/HostingAdminNav";
import { HostingOverview } from "@/components/hosting-admin/HostingOverview";
import { HostingSettings } from "@/components/hosting-admin/HostingSettings";
import { VisitsPage } from "@/components/hosting-admin/VisitsPage";
import { isHostingAdminSection } from "@/components/hosting-admin/sections";
import { needsAttention, type VisitFilter } from "@/lib/hosting/admin";
import { DEFAULT_OPTIONS } from "@/lib/hosting/fields";
import { SAMPLE_ROOMS } from "@/lib/hosting/rooms";
import { PROTOTYPE_TODAY, sampleVisits } from "@/lib/hosting/visit";

export const dynamic = "force-dynamic";

/**
 * Layout check for Admin Hosting without signing in (8 Dec 2026), with made-up visits:
 * ?bagian=ringkasan|kunjungan|tamu|pengaturan, plus ?id=<visit> (opens its sheet in Kunjungan),
 * ?tamu=<key> (opens a person in Tamu) and ?saring=semua|akan|perhatian|selesai.
 */
export default async function DevHostingAdminPage({ searchParams }: { searchParams: Promise<{ bagian?: string; id?: string; tamu?: string; saring?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { bagian, id, tamu, saring } = await searchParams;
  const current = isHostingAdminSection(bagian) ? bagian : "ringkasan";
  const visits = sampleVisits();
  const filter = (["semua", "akan", "perhatian", "selesai"].includes(saring ?? "") ? saring : id ? "semua" : "akan") as VisitFilter;
  return <HostingAdminNav current={current} superAdmin attention={visits.filter(visit => needsAttention(visit, PROTOTYPE_TODAY)).length} className={`${admin.shell} ${marcellus.variable}`} personName="Super admin">
    {current === "ringkasan" && <HostingOverview visits={visits} today={PROTOTYPE_TODAY} />}
    {current === "kunjungan" && <VisitsPage visits={visits} today={PROTOTYPE_TODAY} gaGroup={DEFAULT_OPTIONS.gaGroup} openId={id ?? null} initialFilter={filter} />}
    {current === "tamu" && <GuestsPage visits={visits} today={PROTOTYPE_TODAY} openKey={tamu ?? null} />}
    {current === "pengaturan" && <HostingSettings initial={{ ...DEFAULT_OPTIONS, venueRooms: SAMPLE_ROOMS.slice(0, 3).map(room => room.id) }} rooms={SAMPLE_ROOMS} />}
  </HostingAdminNav>;
}
