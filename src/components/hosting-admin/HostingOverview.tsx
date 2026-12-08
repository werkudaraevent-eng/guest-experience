import { Card, PageHeader, Pill } from "@/components/console";
import { addDays, adminStatus, countdown, daysFrom, needsAttention } from "@/lib/hosting/admin";
import { guestCounts, isDone, sayDay, sayTimes, type Visit } from "@/lib/hosting/visit";
import css from "./hosting-admin.module.css";
import { hostingAdminHref } from "./sections";

const byTime = (a: Visit, b: Visit) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);
const WEEKDAY = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const dayOf = (date: string) => new Date(`${date}T12:00:00Z`);

/**
 * Admin Hosting → Ringkasan (8 Dec 2026): built around dates, because what GA and HR ask is "when".
 * One line of numbers, then the next seven days as a row of days with the visits in them, then what
 * needs attention with how many days are left, then what comes after. Reads only; each visit links
 * into its sheet in Kunjungan.
 */
export function HostingOverview({ visits, today }: { visits: Visit[]; today: string }) {
  const upcoming = visits.filter(visit => !isDone(visit, today)).sort(byTime);
  const days = Array.from({ length: 7 }, (_, index) => addDays(today, index));
  const week = upcoming.filter(visit => daysFrom(today, visit.date) <= 6);
  const later = upcoming.filter(visit => daysFrom(today, visit.date) > 6);
  const attention = upcoming.filter(visit => needsAttention(visit, today));
  const guestsThisWeek = week.reduce((sum, visit) => sum + guestCounts(visit).total, 0);

  return <>
    <PageHeader title="Ringkasan" subtitle="Kunjungan seminggu ke depan, per tanggal." />
    <p className={css.summary}>
      <span><strong>{week.length}</strong> kunjungan</span>
      <span><strong>{guestsThisWeek}</strong> tamu</span>
      <a href={hostingAdminHref("kunjungan", "&saring=perhatian")} data-warn={attention.length > 0 || undefined}><strong>{attention.length}</strong> perlu perhatian</a>
    </p>
    <div className={css.stack}>
      <Card title="7 hari ke depan" action={{ label: "Semua kunjungan", href: hostingAdminHref("kunjungan") }}>
        <ol className={css.week} aria-label="Kunjungan per hari">{days.map(date => {
          const here = week.filter(visit => visit.date === date);
          return <li key={date} className={css.day} data-today={date === today || undefined} data-empty={here.length === 0 || undefined}>
            <div className={css.dayHead}><span>{WEEKDAY[dayOf(date).getUTCDay()]}</span><strong>{dayOf(date).getUTCDate()}</strong>{date === today && <em>Hari ini</em>}</div>
            {here.length === 0 ? <p className={css.dayNone}>Kosong</p>
              : <ul>{here.map(visit => <li key={visit.id}>
                <a className={css.block} data-warn={needsAttention(visit, today) || undefined} href={hostingAdminHref("kunjungan", `&id=${visit.id}`)}>
                  <span className={css.blockTime}>{sayTimes(visit.time, visit.endTime)}</span>
                  <strong>{visit.title}</strong>
                  <span className={css.blockMeta}>{guestCounts(visit).total} tamu · {visit.owner}</span>
                </a>
              </li>)}</ul>}
          </li>;
        })}</ol>
      </Card>
      <Card title="Perlu perhatian" action={{ label: "Lihat semua", href: hostingAdminHref("kunjungan", "&saring=perhatian") }}>
        {attention.length === 0 ? <p className={css.muted}>Tidak ada. Semua kunjungan yang akan datang sudah punya tamu dan tim GA sudah diberi tahu.</p>
          : <ul className={css.todo}>{attention.map(visit => <li key={visit.id}>
            <span className={css.countdown} data-soon={daysFrom(today, visit.date) <= 2 || undefined}>{countdown(today, visit.date)}</span>
            <a href={hostingAdminHref("kunjungan", `&id=${visit.id}`)}>{visit.title}</a>
            <span className={css.pills}><span className={css.muted}>{sayDay(visit.date)}</span><Pill tone={adminStatus(visit, today).tone}>{adminStatus(visit, today).word}</Pill></span>
          </li>)}</ul>}
      </Card>
      {later.length > 0 && <Card title="Setelah itu">
        <ul className={css.todo}>{later.map(visit => <li key={visit.id}>
          <span className={css.countdown}>{countdown(today, visit.date)}</span>
          <a href={hostingAdminHref("kunjungan", `&id=${visit.id}`)}>{visit.title}</a>
          <span className={css.muted}>{sayDay(visit.date)} · {sayTimes(visit.time, visit.endTime)} · {visit.owner}</span>
        </li>)}</ul>
      </Card>}
    </div>
  </>;
}
