import { CalendarCheck2, CalendarDays, TriangleAlert, UsersRound } from "lucide-react";
import { Card, PageHeader, Pill, StatCard, StatRow } from "@/components/console";
import { adminStatus, daysFrom, needsAttention } from "@/lib/hosting/admin";
import { knownGuests } from "@/lib/hosting/directory";
import { guestCounts, isDone, sayDay, sayTimes, type Visit } from "@/lib/hosting/visit";
import css from "./hosting-admin.module.css";
import { hostingAdminHref } from "./sections";

/**
 * Admin Hosting → Ringkasan (8 Dec 2026): the numbers of the week and the visits somebody has to
 * do something about, each a link into its sheet in Kunjungan. Reads only; nothing here changes data.
 */
export function HostingOverview({ visits, today }: { visits: Visit[]; today: string }) {
  const upcoming = visits.filter(visit => !isDone(visit, today));
  const week = upcoming.filter(visit => daysFrom(today, visit.date) <= 7);
  const attention = upcoming.filter(visit => needsAttention(visit, today));
  const guestsThisWeek = week.reduce((sum, visit) => sum + guestCounts(visit).total, 0);
  const returning = knownGuests(visits, today).filter(guest => guest.visited > 0).length;
  const next = [...week].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)).slice(0, 5);

  return <>
    <PageHeader title="Ringkasan" subtitle="Kunjungan pekan ini dan yang perlu diurus tim GA dan HR." />
    <StatRow label="Angka kunjungan">
      <StatCard label="Kunjungan pekan ini" value={week.length} note="7 hari ke depan" icon={<CalendarDays size={18} />} href={hostingAdminHref("kunjungan")} />
      <StatCard label="Tamu pekan ini" value={guestsThisWeek} note="orang dan perusahaan" icon={<UsersRound size={18} />} href={hostingAdminHref("tamu")} />
      <StatCard label="Perlu perhatian" value={attention.length} tone={attention.length ? "warn" : "ok"} note={attention.length ? "tanpa tamu atau GA belum tahu" : "semuanya siap"} icon={<TriangleAlert size={18} />} href={hostingAdminHref("kunjungan", "&saring=perhatian")} />
      <StatCard label="Tamu langganan" value={returning} note="pernah datang sebelumnya" icon={<CalendarCheck2 size={18} />} href={hostingAdminHref("tamu")} />
    </StatRow>
    <div className={css.stack}>
      <Card title="Perlu perhatian" action={{ label: "Lihat semua", href: hostingAdminHref("kunjungan", "&saring=perhatian") }}>
        {attention.length === 0 ? <p className={css.muted}>Tidak ada. Semua kunjungan yang akan datang sudah punya tamu dan tim GA sudah diberi tahu.</p>
          : <ul className={css.todo}>{attention.map(visit => <li key={visit.id}>
            <a href={hostingAdminHref("kunjungan", `&id=${visit.id}`)}>{visit.title}</a>
            <span className={css.pills}><span className={css.muted}>{sayDay(visit.date)}</span><Pill tone={adminStatus(visit, today).tone}>{adminStatus(visit, today).word}</Pill></span>
          </li>)}</ul>}
      </Card>
      <Card title="Berikutnya" action={{ label: "Semua kunjungan", href: hostingAdminHref("kunjungan") }}>
        {next.length === 0 ? <p className={css.muted}>Tidak ada kunjungan dalam 7 hari ke depan.</p>
          : <ul className={css.todo}>{next.map(visit => <li key={visit.id}>
            <a href={hostingAdminHref("kunjungan", `&id=${visit.id}`)}>{visit.title}</a>
            <span className={css.muted}>{sayDay(visit.date)} · {sayTimes(visit.time, visit.endTime)} · {visit.owner}</span>
          </li>)}</ul>}
      </Card>
    </div>
  </>;
}
