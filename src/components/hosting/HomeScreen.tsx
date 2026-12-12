"use client";

import { useMemo, useRef, useState } from "react";
import { CalendarPlus, ChevronLeft, ChevronRight, Plus, ReceiptText, Send, Tv } from "lucide-react";
import app from "@/components/hr/app.module.css";
import { callName, type HostingProfile } from "@/lib/hosting/profile";
import { headcount, isDone, nextToSend, sayDay, sayTime, sayTimes, stateCounts, visitStatus, type Visit } from "@/lib/hosting/visit";
import { byDay, dayHeading, dayMarks, dayWords, monthOf, monthWeeks, sayMonth, shiftMonth, WEEKDAYS } from "@/lib/hosting/calendar";
import css from "./hosting.module.css";

/*
 * Hosting's home (8 Dec 2026), made without the bottom menu. Since 10 Dec 2026 (calmer, the owner's
 * ask), top to bottom: the header (the avatar opens the account, Riwayat the finished visits), the
 * month calendar with a mark on each day that has a visit (a filled dot theirs, a ring someone
 * else's), the person's OWN visits to come (each says what is still to do, so no separate to-do
 * list), then other people's next visits grouped by day; "Lihat semua" opens the full list. Rows
 * sit in one rounded group with thin dividers, not a card each. Tapping a day lists that day instead.
 */

/** "Dita Contoh" → "DC": the avatar's letters. */
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]!.toUpperCase()).join("");

/** The profile photo, or the initials when the account has none (or it does not load). */
function Face({ name, photo }: { name: string; photo?: string | null }) {
  const [failed, setFailed] = useState(false);
  // eslint-disable-next-line @next/next/no-img-element -- a redirect to a signed storage address; next/image would cache it
  return photo && !failed ? <img src={photo} alt="" decoding="async" onError={() => setFailed(true)} /> : <>{initials(name)}</>;
}

/** The avatar button: opens the account. Also drawn big on the account page (`size`). */
export function Avatar({ name, photo, size = "small", onClick }: { name: string; photo?: string | null; size?: "small" | "large"; onClick?(): void }) {
  if (!onClick) return <span className={`${css.avatar} ${size === "large" ? css.avatarLarge : ""}`} aria-hidden><Face name={name} photo={photo} /></span>;
  return <button type="button" className={css.avatar} aria-label={`Akun ${name}`} onClick={onClick}><Face name={name} photo={photo} /></button>;
}

function HomeHead({ profile, today, onAccount, onHistory }: { profile: HostingProfile; today: string; onAccount(): void; onHistory(): void }) {
  return <header className={css.homeHead}>
    <Avatar name={profile.name} photo={profile.photo} onClick={onAccount} />
    <div className={css.homeWho}>
      <p className={css.homeDate}>{sayDay(today)}</p>
      <h1 className={css.homeHello}>Halo, {callName(profile)}</h1>
    </div>
    <button type="button" className={css.historyButton} aria-label="Riwayat" onClick={onHistory}><ReceiptText size={20} aria-hidden /></button>
  </header>;
}

/** What is still to do for one of the person's visits, in a few words ("Kirim undangan ke 2 tamu"), or "". */
export function nextTask(visit: Visit): string {
  const unsent = visit.guests.filter(guest => guest.state === "belum").length;
  if (nextToSend(visit)) return `Kirim undangan ke ${unsent} tamu`;
  if (!visit.gaSent && visit.guests.length > 0) return "Beri tahu tim GA";
  return "";
}

/** A visit as a card of a list: the day as a tile, the name, the time and guests, how far the invitations are. `own` marks the person's own (a bar in the action colour). */
export function VisitCard({ visit, today, owner, own = false, onOpen }: { visit: Visit; today: string; owner?: string; own?: boolean; onOpen(id: string): void }) {
  const done = isDone(visit, today);
  const day = new Date(`${visit.date}T00:00:00Z`);
  const month = sayDay(visit.date).split(" ").pop() ?? "";
  const counts = stateCounts(visit);
  const total = headcount(visit);
  return <li><button type="button" className={css.vcard} data-done={done || undefined} data-own={own || undefined} onClick={() => onOpen(visit.id)}>
    <span className={css.vdate} aria-hidden><b>{Number.isNaN(day.getTime()) ? "" : day.getUTCDate()}</b><span>{month}</span></span>
    <span className={css.vbody}>
      <span className={css.vtitle}>{visit.title}</span>
      <span className={css.vline}>{sayDay(visit.date)} · {sayTime(visit.time)}{owner ? ` · ${owner}` : ""}{total > 0 ? ` · ${total} tamu` : ""}</span>
      <span className={css.vstatus} data-tone={visitStatus(visit, today).tone}>{visitStatus(visit, today).word}{!done && counts.dibuka + counts.hadir > 0 ? ` · ${counts.dibuka + counts.hadir} dibuka` : ""}</span>
    </span>
    <ChevronRight size={18} className={css.vchevron} aria-hidden />
  </button></li>;
}

/**
 * A visit in a list grouped by day (the day is the group's heading): the name, the hours and guests,
 * then whose it is. The person's own carries a bar in the action colour and the word "Kamu", so it
 * is told apart without colour too; someone else's says the maker's name.
 */
export function VisitRow({ visit, me, today, withDay = false, onOpen }: { visit: Visit; me: string; today: string; /** The day in the line (a list not grouped by day). */ withDay?: boolean; onOpen(id: string): void }) {
  const own = visit.owner === me;
  const total = headcount(visit);
  const status = visitStatus(visit, today);
  // The person's own visit says what is still to do instead of its status; someone else's says whose it is.
  const task = own ? nextTask(visit) : "";
  return <li><button type="button" className={css.vrow} data-own={own || undefined} onClick={() => onOpen(visit.id)}>
    <span className={css.vbody}>
      <span className={css.vtitle}>{visit.title}</span>
      <span className={css.vline}>{withDay ? `${sayDay(visit.date)} · ` : ""}{sayTimes(visit.time, visit.endTime)}{total > 0 ? ` · ${total} tamu` : ""}</span>
      <span className={css.vwho}>
        {/* Under "Kunjunganmu" (withDay) the section already says whose; elsewhere the tag tells them apart. */}
        {own ? (withDay ? null : <b className={css.youTag}>Kamu</b>) : <span className={css.vowner}>{visit.owner}</span>}
        {task ? <span className={css.vtask}>{task}</span> : <span className={css.vstatus} data-tone={status.tone}>{status.word}</span>}
      </span>
    </span>
    <ChevronRight size={18} className={css.vchevron} aria-hidden />
  </button></li>;
}

/** Visits as groups by day: "Hari ini" and "Besok" (with the date beside them), then each date. Used on the home and on the full list. */
export function VisitGroups({ visits, me, today, onOpen }: { visits: Visit[]; me: string; today: string; onOpen(id: string): void }) {
  return <div className={css.dayGroups}>
    {byDay(visits).map(group => {
      const heading = dayHeading(group.date, today);
      return <section key={group.date} className={css.dayGroup} aria-label={heading === sayDay(group.date) ? heading : `${heading}, ${sayDay(group.date)}`}>
        <h3 className={css.dayHead}>{heading}{heading !== sayDay(group.date) && <span>{sayDay(group.date)}</span>}</h3>
        <ul className={css.vgroup}>{group.visits.map(visit => <VisitRow key={visit.id} visit={visit} me={me} today={today} onOpen={onOpen} />)}</ul>
      </section>;
    })}
  </div>;
}

/** The person's own visits still to come, first on the home: at most three, the rest in Lihat semua. */
const OWN_SHOWN = 3;
function OwnVisits({ visits, today, onOpen, onAll }: { visits: Visit[]; today: string; onOpen(id: string): void; onAll(): void }) {
  if (visits.length === 0) return null;
  return <section className={css.vsection} aria-labelledby="own-visits">
    <div className={css.listHead}>
      <h2 id="own-visits" className={css.listTitle}><span className={css.ownDot} aria-hidden />Kunjunganmu</h2>
      {visits.length > OWN_SHOWN && <button type="button" className={css.textButton} onClick={onAll}>Lihat semua ({visits.length})</button>}
    </div>
    <ul className={css.vgroup}>{visits.slice(0, OWN_SHOWN).map(visit => <VisitRow key={visit.id} visit={visit} me={visit.owner} today={today} withDay onOpen={onOpen} />)}</ul>
  </section>;
}

/** Which month the calendar shows and the day picked in it (null: none). Kept by the app, so it stays after a visit is opened. */
export type HomeCalendar = { month: string; day: string | null };

/**
 * The month, Monday first, with a mark under each day that has a visit: a filled dot in the action
 * colour for the person's own, a ring in grey for others' (the shape differs too, not only the
 * colour). Arrows or a swipe change the month; days before today are dimmed. A day is picked by a tap.
 */
function MonthCalendar({ me, today, visits, value, onChange }: { me: string; today: string; visits: Visit[]; value: HomeCalendar; onChange(next: HomeCalendar): void }) {
  const marks = useMemo(() => dayMarks(visits, me), [visits, me]);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const first = monthOf(today);
  const canBack = value.month > first;
  const move = (by: number) => { if (by < 0 && !canBack) return; onChange({ month: shiftMonth(value.month, by), day: null }); };
  return <section className={css.calendar} aria-labelledby="calendar-month"
    onTouchStart={event => { const point = event.touches[0]; touch.current = point ? { x: point.clientX, y: point.clientY } : null; }}
    onTouchEnd={event => {
      const start = touch.current, point = event.changedTouches[0];
      touch.current = null;
      if (!start || !point) return;
      const dx = point.clientX - start.x, dy = point.clientY - start.y;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx < 0 ? 1 : -1);
    }}>
    <div className={css.calHead}>
      <h2 id="calendar-month" className={css.calMonth} aria-live="polite">{sayMonth(value.month)}</h2>
      <button type="button" className={css.calArrow} aria-label="Bulan sebelumnya" disabled={!canBack} onClick={() => move(-1)}><ChevronLeft size={20} aria-hidden /></button>
      <button type="button" className={css.calArrow} aria-label="Bulan berikutnya" onClick={() => move(1)}><ChevronRight size={20} aria-hidden /></button>
    </div>
    <div className={css.calGrid} key={value.month} role="group" aria-label={`Hari di ${sayMonth(value.month)}`}>
      {WEEKDAYS.map(day => <span key={day} className={css.calWeekday} aria-hidden>{day}</span>)}
      {monthWeeks(value.month).flat().map((date, index) => {
        if (!date) return <span key={`kosong-${index}`} aria-hidden />;
        const mark = marks.get(date);
        const picked = value.day === date;
        return <button key={date} type="button" className={css.calDay} aria-pressed={picked} aria-current={date === today ? "date" : undefined}
          aria-label={dayWords(date, mark)} disabled={date < today} data-today={date === today || undefined}
          onClick={() => onChange({ ...value, day: picked ? null : date })}>
          <span className={css.calNumber}>{Number(date.slice(8))}</span>
          <span className={css.calMarks} aria-hidden>{mark?.mine ? <i data-kind="mine" /> : null}{mark?.others ? <i data-kind="others" /> : null}</span>
        </button>;
      })}
    </div>
    <ul className={css.calLegend} aria-label="Keterangan">
      <li><i data-kind="mine" aria-hidden />Kunjunganmu</li>
      <li><i data-kind="others" aria-hidden />Orang lain</li>
    </ul>
  </section>;
}

/** How many visits to come the home lists under the calendar; the rest are in Lihat semua. */
export const HOME_SHORT_LIST = 5;

/** Nothing yet: what a visit is made of, in the three steps the committee takes, and the one button that starts it. */
const FIRST_STEPS = [
  { icon: CalendarPlus, title: "Isi acara dan tamu", text: "Tanggal, jam, dan nama tamu. Cukup itu." },
  { icon: Send, title: "Kirim undangan", text: "Lewat WhatsApp, dengan pesan yang sudah siap." },
  { icon: Tv, title: "Tamu disambut", text: "Namanya tampil di layar TV lobi saat tiba." },
] as const;

function NoVisits({ onNew }: { onNew(): void }) {
  return <section className={css.noVisits} aria-labelledby="no-visits-title">
    <span className={css.noVisitsMark} aria-hidden><CalendarPlus size={30} /></span>
    <h2 id="no-visits-title" className={css.noVisitsTitle}>Belum ada kunjungan</h2>
    <p className={css.noVisitsText}>Ada tamu yang akan datang ke kantor? Buat kunjungannya, kami bantu sampai mereka disambut.</p>
    <ol className={css.noVisitsSteps}>
      {FIRST_STEPS.map(({ icon: Icon, title, text }, index) => <li key={title}>
        <span className={css.noVisitsStep} aria-hidden><Icon size={18} /></span>
        <span><strong>{index + 1}. {title}</strong><small>{text}</small></span>
      </li>)}
    </ol>
    <button type="button" className={css.noVisitsButton} onClick={onNew}><Plus size={20} aria-hidden />Request hosting</button>
  </section>;
}

export function HomeScreen({ me, profile, today, mine, everyone, calendar, onCalendar, onOpen, onNew, onAccount, onHistory, onAll }: {
  me: string; profile: HostingProfile; today: string; mine: Visit[]; everyone: Visit[];
  /** The calendar's month and picked day, kept by the app. */ calendar: HomeCalendar; onCalendar(next: HomeCalendar): void;
  onOpen(id: string): void; onNew(): void; onAccount(): void; onHistory(): void;
  /** Lihat semua: the full list of visits to come, all of them or only the person's own. */ onAll(only: "semua" | "saya"): void;
}) {
  const day = calendar.day;
  const ofDay = day ? everyone.filter(visit => visit.date === day) : [];
  const others = everyone.filter(visit => visit.owner !== me);
  return <div className={`${app.screen} ${css.homeScreen}`}>
    <HomeHead profile={profile} today={today} onAccount={onAccount} onHistory={onHistory} />
    {/* What this screen is (12 Dec 2026, owner's feedback): the calendar of hosting visits, not yet a request. */}
    <div className={css.homeSection}><h2>Kalender Hosting</h2><p>Kunjungan tamu ke kantor. Buat request lewat tombol di bawah.</p></div>
    {everyone.length > 0 ? <>
      <MonthCalendar me={me} today={today} visits={everyone} value={calendar} onChange={onCalendar} />
      {day
        ? <section className={css.vsection} aria-label={`Kunjungan ${sayDay(day)}`}>
          <div className={css.listHead}>
            <h2 className={css.listTitle}>{dayHeading(day, today)}{dayHeading(day, today) !== sayDay(day) && <span>{sayDay(day)}</span>}</h2>
            <button type="button" className={css.textButton} onClick={() => onCalendar({ ...calendar, day: null })}>Semua</button>
          </div>
          {ofDay.length > 0
            ? <ul className={css.vgroup}>{ofDay.map(visit => <VisitRow key={visit.id} visit={visit} me={me} today={today} onOpen={onOpen} />)}</ul>
            : <p className={css.dayEmpty}>Tidak ada kunjungan di tanggal ini.</p>}
        </section>
        : <>
          <OwnVisits visits={mine} today={today} onOpen={onOpen} onAll={() => onAll("saya")} />
          {others.length > 0 && <section className={css.vsection} aria-label="Kunjungan orang lain">
            <div className={css.listHead}>
              <h2 className={css.listTitle}><span className={css.otherDot} aria-hidden />Orang lain</h2>
              <button type="button" className={css.textButton} onClick={() => onAll("semua")}>Lihat semua ({everyone.length})</button>
            </div>
            <VisitGroups visits={others.slice(0, HOME_SHORT_LIST)} me={me} today={today} onOpen={onOpen} />
          </section>}
        </>}
    </> : <NoVisits onNew={onNew} />}
    {everyone.length > 0 && <button type="button" className={css.fab} onClick={onNew}><Plus size={22} aria-hidden />Request hosting</button>}
  </div>;
}
