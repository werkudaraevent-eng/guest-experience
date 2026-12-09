"use client";

import { Card, PageHeader, Pill } from "@/components/console";
import { adminStatus, countdown, daysFrom, needsAttention } from "@/lib/hosting/admin";
import { guestCounts, isDone, sayDay, type Visit } from "@/lib/hosting/visit";
import css from "./hosting-admin.module.css";
import { HostingCalendar } from "./HostingCalendar";
import { useHostingAdminHref } from "./base";

const byTime = (a: Visit, b: Visit) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);

/**
 * Admin Hosting → Ringkasan (8 Dec 2026): built around dates, because what GA and HR ask is "when".
 * One line of numbers, the month calendar they already use, then what needs attention with how many
 * days are left. Reads only; each visit links
 * into its sheet in Kunjungan.
 */
export function HostingOverview({ visits, today }: { visits: Visit[]; today: string }) {
  const adminHref = useHostingAdminHref();
  const upcoming = visits.filter(visit => !isDone(visit, today)).sort(byTime);
  const week = upcoming.filter(visit => daysFrom(today, visit.date) <= 6);
  const attention = upcoming.filter(visit => needsAttention(visit, today));
  const guestsThisWeek = week.reduce((sum, visit) => sum + guestCounts(visit).total, 0);

  return <>
    <PageHeader title="Ringkasan" subtitle="Kalender kunjungan dan yang perlu diurus tim GA dan HR." />
    <p className={css.summary}>
      <span><strong>{week.length}</strong> kunjungan</span>
      <span><strong>{guestsThisWeek}</strong> tamu</span>
      <a href={adminHref("kunjungan", "&saring=perhatian")} data-warn={attention.length > 0 || undefined}><strong>{attention.length}</strong> perlu perhatian</a>
    </p>
    <div className={css.stack}>
      <Card title="Kalender kunjungan" action={{ label: "Semua kunjungan", href: adminHref("kunjungan") }}>
        <HostingCalendar visits={visits} today={today} />
      </Card>
      <Card title="Perlu perhatian" action={{ label: "Lihat semua", href: adminHref("kunjungan", "&saring=perhatian") }}>
        {attention.length === 0 ? <p className={css.muted}>Tidak ada. Semua kunjungan yang akan datang sudah punya tamu dan tim GA sudah diberi tahu.</p>
          : <ul className={css.todo}>{attention.map(visit => <li key={visit.id}>
            <span className={css.countdown} data-soon={daysFrom(today, visit.date) <= 2 || undefined}>{countdown(today, visit.date)}</span>
            <a href={adminHref("kunjungan", `&id=${visit.id}`)}>{visit.title}</a>
            <span className={css.pills}><span className={css.muted}>{sayDay(visit.date)}</span><Pill tone={adminStatus(visit, today).tone}>{adminStatus(visit, today).word}</Pill></span>
          </li>)}</ul>}
      </Card>
    </div>
  </>;
}
