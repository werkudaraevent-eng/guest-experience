"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { ConsoleButton } from "@/components/console";
import { addMonths, monthGrid, monthLabel, needsAttention } from "@/lib/hosting/admin";
import { guestCounts, isDone, sayDay, sayTimes, type Visit } from "@/lib/hosting/visit";
import css from "./hosting-admin.module.css";
import { useHostingAdminHref } from "./base";

const HEAD = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const SHOWN = 3;

/**
 * A month calendar, Monday first, the way GA and HR already read dates (8 Dec 2026). A wide screen
 * shows each visit as a small block in its day (time and name); a phone shows a dot per visit and
 * the list of the chosen day below. Past visits are dimmed; a visit someone must chase is amber.
 */
export function HostingCalendar({ visits, today }: { visits: Visit[]; today: string }) {
  const adminHref = useHostingAdminHref();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [picked, setPicked] = useState(today);
  const weeks = monthGrid(month);
  const on = (date: string) => visits.filter(visit => visit.date === date).sort((a, b) => a.time.localeCompare(b.time));
  const chosen = on(picked);
  const go = (count: number) => { const next = addMonths(month, count); setMonth(next); setPicked(next === today.slice(0, 7) ? today : `${next}-01`); };

  return <div className={css.calendar}>
    <div className={css.calBar}>
      <h3 className={css.calTitle} aria-live="polite">{monthLabel(month)}</h3>
      <div className={css.calNav}>
        <ConsoleButton onClick={() => { setMonth(today.slice(0, 7)); setPicked(today); }}>Hari ini</ConsoleButton>
        <button type="button" className={css.calArrow} aria-label="Bulan sebelumnya" onClick={() => go(-1)}><ChevronLeft size={18} aria-hidden /></button>
        <button type="button" className={css.calArrow} aria-label="Bulan berikutnya" onClick={() => go(1)}><ChevronRight size={18} aria-hidden /></button>
      </div>
    </div>
    <table className={css.calGrid}>
      <thead><tr>{HEAD.map(day => <th key={day} scope="col">{day}</th>)}</tr></thead>
      <tbody>{weeks.map(week => <tr key={week[0]}>{week.map(date => {
        const here = on(date);
        return <td key={date} data-out={!date.startsWith(month) || undefined} data-today={date === today || undefined} data-picked={date === picked || undefined}>
          <button type="button" className={css.calDay} aria-label={`${sayDay(date)}, ${here.length} kunjungan`} aria-pressed={date === picked} onClick={() => setPicked(date)}>
            <span className={css.calNumber}>{Number(date.slice(8))}</span>
            <span className={css.calDots} aria-hidden>{here.map(visit => <i key={visit.id} data-warn={needsAttention(visit, today) || undefined} data-done={isDone(visit, today) || undefined} />)}</span>
          </button>
          <ul className={css.calBlocks}>
            {here.slice(0, SHOWN).map(visit => <li key={visit.id}>
              <a href={adminHref("kunjungan", `&id=${visit.id}`)} data-warn={needsAttention(visit, today) || undefined} data-done={isDone(visit, today) || undefined}>
                <span>{visit.time.replace(":", ".")}</span> {visit.title}
              </a>
            </li>)}
            {here.length > SHOWN && <li className={css.calMore}>+{here.length - SHOWN} lagi</li>}
          </ul>
        </td>;
      })}</tr>)}</tbody>
    </table>
    <section className={css.calDayList} aria-label={`Kunjungan ${sayDay(picked)}`}>
      <h4>{sayDay(picked)}</h4>
      {chosen.length === 0 ? <p className={css.muted}>Tidak ada kunjungan.</p>
        : <ul className={css.todo}>{chosen.map(visit => <li key={visit.id}>
          <a href={adminHref("kunjungan", `&id=${visit.id}`)}>{visit.title}</a>
          <span className={css.muted}>{sayTimes(visit.time, visit.endTime)} · {guestCounts(visit).total} tamu · {visit.owner}</span>
        </li>)}</ul>}
    </section>
  </div>;
}
