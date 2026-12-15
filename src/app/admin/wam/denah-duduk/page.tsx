import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { PraWamSeating, type SeatSessionTab } from "@/components/admin/wam/PraWamSeating";
import { WamAdminFrame } from "@/components/admin/wam/WamAdminFrame";
import { WAM_ADMIN_LABEL, wamCrumbs, wamSection } from "@/components/admin/wam/sections";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage } from "@/lib/server/admin-session";
import { inviteOverview } from "@/lib/server/pra-wam/invitation-admin";
import { SEAT_MIGRATION, hostRoles, seatCounts, seatPlan } from "@/lib/server/pra-wam/invitation-seats";
import { seatHeadcount } from "@/lib/pra-wam/invitation-seating";
import { INVITE_MIGRATION } from "@/lib/server/pra-wam/invite-flag";
import { wamAdminPath } from "@/lib/routes";

export const dynamic = "force-dynamic";
export const metadata = { title: `${wamSection("denah").label} · ${WAM_ADMIN_LABEL}` };

/** Any admin: Denah duduk (15 Des 2026), who sits in which chair of each ITAMxBOD session. ?sesi=<id> picks the session. */
export default async function WamSeatingPage({ searchParams }: { searchParams: Promise<{ sesi?: string }> }) {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const [overview, { sesi }] = await Promise.all([inviteOverview(), searchParams]);
  const [counts, hosts] = await Promise.all([seatCounts(overview.sessions.map(session => session.id)), hostRoles()]);
  const tabs: SeatSessionTab[] = overview.sessions.map(session => ({
    id: session.id, title: session.title, startsAt: session.startsAt, endsAt: session.endsAt, place: session.place, status: session.status,
    people: seatHeadcount(session.people.map(person => person.id), hosts.keys()), seated: counts.get(session.id) ?? 0, href: `${wamAdminPath.seating}?sesi=${session.id}`,
  }));
  const current = tabs.find(tab => tab.id === sesi) ?? tabs[0];
  const plan = current ? await seatPlan(current.id) : null;
  return <WamAdminFrame current="denah" wide>
    <PraWamSeating key={current?.id ?? "none"} inviteMigrated={overview.migrated} inviteMigration={INVITE_MIGRATION} seatMigration={SEAT_MIGRATION} sessions={tabs} initial={plan}
      crumbs={wamCrumbs("denah")} title={wamSection("denah").label} />
  </WamAdminFrame>;
}
