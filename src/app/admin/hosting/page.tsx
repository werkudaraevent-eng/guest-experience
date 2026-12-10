import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import admin from "@/components/admin/admin.module.css";
import { marcellus } from "@/components/tv/font";
import { GuestsPage } from "@/components/hosting-admin/GuestsPage";
import { HostingAdminNav } from "@/components/hosting-admin/HostingAdminNav";
import { HostingOverview } from "@/components/hosting-admin/HostingOverview";
import { HostingSettingsLive } from "@/components/hosting-admin/HostingSettingsLive";
import { VisitsPage } from "@/components/hosting-admin/VisitsPage";
import { isHostingAdminSection } from "@/components/hosting-admin/sections";
import { Notice } from "@/components/ui";
import { needsAttention, type VisitFilter } from "@/lib/hosting/admin";
import { HOSTING_ADMIN, HOSTING_PATH } from "@/lib/routes";
import { currentAdmin, requireAdminPage } from "@/lib/server/admin-session";
import { isSupabaseConfigured, ServiceError } from "@/lib/server/config";
import { adminViewer, listManagers } from "@/lib/server/hosting/admin";
import { todayWib } from "@/lib/server/hosting/map";
import { getOptions, listVisits } from "@/lib/server/hosting/visits";
import { allRooms } from "@/lib/server/hosting/rooms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin Hosting" };

/**
 * Admin Hosting (9 Dec 2026): the same pages as the prototype (/dev-preview/hosting-admin) on the real visits.
 * ?bagian=ringkasan|kunjungan|tamu|pengaturan, plus ?id=<visit> (opens its sheet in Kunjungan),
 * ?tamu=<key> (opens a person in Tamu) and ?saring=semua|akan|perhatian|selesai. Opens for the super admin and a
 * personal admin with the "hosting" grant (the proxy and requireAdminPage by the address); HR and GA by job use the same pages from the app's Akun.
 */
export default async function HostingAdminPage({ searchParams }: { searchParams: Promise<{ bagian?: string; id?: string; tamu?: string; saring?: string }> }) {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const { bagian, id, tamu, saring } = await searchParams;
  const current = isHostingAdminSection(bagian) ? bagian : "ringkasan";
  const actor = await currentAdmin();
  const shell = { current, superAdmin: actor?.role === "super", personName: actor?.name, className: `${admin.shell} ${marcellus.variable}`, base: HOSTING_ADMIN, appHref: HOSTING_PATH };

  let data;
  try {
    const viewer = await adminViewer();
    const [visits, options, managers, rooms] = await Promise.all([listVisits(viewer), getOptions(), listManagers(), current === "pengaturan" ? allRooms() : Promise.resolve([])]);
    data = { visits, options, managers, rooms, today: todayWib() };
  } catch (error) {
    // Before the migration a 503 says what it waits for, in the frame; anything else is a real error.
    if (error instanceof ServiceError && error.status === 503) return <HostingAdminNav {...shell}><Notice tone="warning">{error.message}</Notice></HostingAdminNav>;
    throw error;
  }
  const filter = (["semua", "akan", "perhatian", "selesai"].includes(saring ?? "") ? saring : id ? "semua" : "akan") as VisitFilter;
  return <HostingAdminNav {...shell} attention={data.visits.filter(visit => needsAttention(visit, data.today)).length}>
    {current === "ringkasan" && <HostingOverview visits={data.visits} today={data.today} />}
    {current === "kunjungan" && <VisitsPage visits={data.visits} today={data.today} gaGroup={data.options.gaGroup} meals={data.options.meals} openId={id ?? null} initialFilter={filter} real />}
    {current === "tamu" && <GuestsPage visits={data.visits} today={data.today} openKey={tamu ?? null} />}
    {current === "pengaturan" && <HostingSettingsLive initial={data.options} managers={data.managers} rooms={data.rooms} />}
  </HostingAdminNav>;
}
