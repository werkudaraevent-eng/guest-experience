"use client";

import { BellRing, CalendarDays, ChevronRight, History, Plus, Send } from "lucide-react";
import { Empty, Group, RowButton, Segmented } from "@/components/hr/ui";
import app from "@/components/hr/app.module.css";
import { countdown } from "@/lib/hosting/admin";
import { guestCounts, isDone, nextToSend, sayDay, sayTime, sayTimes, stateCounts, visitStatus, type Visit } from "@/lib/hosting/visit";
import css from "./hosting.module.css";

/*
 * Hosting's home (8 Dec 2026), made without the bottom menu: a header with the person's avatar
 * (their account) and Riwayat (the finished visits), the one big button, the next visit as a card
 * with how far its invitations have come, what still needs doing, and the visits after it.
 */

export type Scope = "saya" | "semua";

/** "Dita Contoh" → "DC": the avatar's letters. */
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]!.toUpperCase()).join("");

/** The avatar button: opens the account. Also drawn big on the account page (`size`). */
export function Avatar({ name, size = "small", onClick }: { name: string; size?: "small" | "large"; onClick?(): void }) {
  const letters = initials(name);
  if (!onClick) return <span className={`${css.avatar} ${size === "large" ? css.avatarLarge : ""}`} aria-hidden>{letters}</span>;
  return <button type="button" className={css.avatar} aria-label={`Akun ${name}`} onClick={onClick}>{letters}</button>;
}

function HomeHead({ me, today, onAccount, onHistory }: { me: string; today: string; onAccount(): void; onHistory(): void }) {
  return <header className={css.homeHead}>
    <Avatar name={me} onClick={onAccount} />
    <div className={css.homeWho}>
      <p className={css.homeDate}>{sayDay(today)}</p>
      <h1 className={css.homeHello}>Halo, {me.split(" ")[0]}</h1>
    </div>
    <button type="button" className={css.historyButton} aria-label="Riwayat" onClick={onHistory}><History size={20} aria-hidden /></button>
  </header>;
}

/** The first of the person's visits that is still to come: big, with the countdown and the invitations' progress. */
function NextCard({ visit, today, onOpen }: { visit: Visit; today: string; onOpen(id: string): void }) {
  const { total, sent } = guestCounts(visit);
  const first = visit.guests[0]?.name;
  const who = total === 0 ? "Belum ada tamu" : total === 1 ? first : `${first} dan ${total - 1} lainnya`;
  return <button type="button" className={css.next} onClick={() => onOpen(visit.id)} aria-label={`Kunjungan berikutnya: ${visit.title}`}>
    <span className={css.nextTop}><span>Kunjungan berikutnya</span><span className={css.nextWhen}>{countdown(today, visit.date)}</span></span>
    <span className={css.nextTitle}>{visit.title}</span>
    <span className={css.nextMeta}>{sayDay(visit.date)} · {sayTimes(visit.time, visit.endTime)}<br />{visit.place} · {who}</span>
    {total > 0 && <span className={css.nextProgress}>
      <span className={css.nextBar} aria-hidden><i style={{ width: `${Math.round(sent / total * 100)}%` }} /></span>
      <span className={css.nextFoot}><span>{visitStatus(visit, today).word}</span><ChevronRight size={18} aria-hidden /></span>
    </span>}
  </button>;
}

/** What still needs doing across the person's visits: send the invitations, tell GA. */
function Todo({ visits, onOpen }: { visits: Visit[]; onOpen(id: string): void }) {
  // One row per visit (its name once), the things still to do under it, one per line.
  const items = visits.flatMap(visit => {
    const unsent = visit.guests.filter(guest => guest.state === "belum").length;
    const tasks: string[] = [];
    if (nextToSend(visit)) tasks.push(`Kirim undangan ke ${unsent} tamu`);
    if (!visit.gaSent && visit.guests.length > 0) tasks.push("Beri tahu tim GA");
    return tasks.length > 0 ? [{ id: visit.id, title: visit.title, tasks, send: nextToSend(visit) != null }] : [];
  }).slice(0, 3);
  if (items.length === 0) return null;
  return <Group label="Perlu dikerjakan" icons>
    {items.map(item => <RowButton key={item.id} icon={item.send ? <Send size={20} /> : <BellRing size={20} />} title={item.title}
      sub={item.tasks.map(task => <span key={task} className={css.todoTask}>{task}</span>)} onClick={() => onOpen(item.id)} />)}
  </Group>;
}

/** A visit as a card of a list: the day as a tile, the name, the time and guests, how far the invitations are. */
export function VisitCard({ visit, today, owner, onOpen }: { visit: Visit; today: string; owner?: string; onOpen(id: string): void }) {
  const done = isDone(visit, today);
  const day = new Date(`${visit.date}T00:00:00Z`);
  const month = sayDay(visit.date).split(" ").pop() ?? "";
  const counts = stateCounts(visit);
  const total = visit.guests.length;
  return <li><button type="button" className={css.vcard} data-done={done || undefined} onClick={() => onOpen(visit.id)}>
    <span className={css.vdate} aria-hidden><b>{Number.isNaN(day.getTime()) ? "" : day.getUTCDate()}</b><span>{month}</span></span>
    <span className={css.vbody}>
      <span className={css.vtitle}>{visit.title}</span>
      <span className={css.vline}>{sayDay(visit.date)} · {sayTime(visit.time)}{owner ? ` · ${owner}` : ""}{total > 0 ? ` · ${total} tamu` : ""}</span>
      <span className={css.vstatus} data-tone={visitStatus(visit, today).tone}>{visitStatus(visit, today).word}{!done && counts.dibuka + counts.hadir > 0 ? ` · ${counts.dibuka + counts.hadir} dibuka` : ""}</span>
    </span>
    <ChevronRight size={18} className={css.vchevron} aria-hidden />
  </button></li>;
}

export function HomeScreen({ me, today, mine, everyone, scope, onScope, onOpen, onNew, onAccount, onHistory }: {
  me: string; today: string; mine: Visit[]; everyone: Visit[]; scope: Scope; onScope(scope: Scope): void;
  onOpen(id: string): void; onNew(): void; onAccount(): void; onHistory(): void;
}) {
  const next = mine[0];
  const rest = scope === "saya" ? mine.slice(1) : everyone;
  return <div className={app.screen}>
    <HomeHead me={me} today={today} onAccount={onAccount} onHistory={onHistory} />
    <button type="button" className={css.cta} onClick={onNew}><Plus size={22} aria-hidden />Kunjungan baru</button>
    <Segmented<Scope> label="Kunjungan yang ditampilkan" value={scope} onChange={onScope}
      options={[{ value: "saya", label: "Saya", count: mine.length, unit: "kunjungan" }, { value: "semua", label: "Semua orang", count: everyone.length, unit: "kunjungan" }]} />
    {scope === "saya" && (next
      ? <>
        <NextCard visit={next} today={today} onOpen={onOpen} />
        <Todo visits={mine} onOpen={onOpen} />
      </>
      : <Empty icon={<CalendarDays size={32} aria-hidden />} title="Belum ada kunjungan">Tekan Kunjungan baru, isi acara dan tamunya, lalu kirim undangan.</Empty>)}
    {rest.length > 0 && <section className={css.vsection} aria-label={scope === "saya" ? "Kunjungan berikutnya lagi" : "Kunjungan semua orang"}>
      <h2 className={css.vlabel}>{scope === "saya" ? "Setelah itu" : "Semua yang akan datang"}</h2>
      <ul className={css.vlist}>{rest.map(visit => <VisitCard key={visit.id} visit={visit} today={today} owner={scope === "semua" && visit.owner !== me ? visit.owner : undefined} onOpen={onOpen} />)}</ul>
    </section>}
    {scope === "semua" && everyone.length === 0 && <Empty icon={<CalendarDays size={32} aria-hidden />} title="Belum ada kunjungan">Kunjungan yang dibuat di kantor tampil di sini.</Empty>}
  </div>;
}
