"use client";

import { useState } from "react";
import { BellRing, CalendarPlus, ChevronRight, Plus, ReceiptText, Send, Tv } from "lucide-react";
import { Empty, Group, RowButton } from "@/components/hr/ui";
import app from "@/components/hr/app.module.css";
import { callName, type HostingProfile } from "@/lib/hosting/profile";
import { isDone, nextToSend, sayDay, sayTime, stateCounts, visitStatus, type Visit } from "@/lib/hosting/visit";
import css from "./hosting.module.css";

/*
 * Hosting's home (8 Dec 2026), made without the bottom menu: a header with the person's avatar
 * (their account) and Riwayat (the finished visits), what still needs doing, and ONE list of every
 * visit still to come, the person's own and everyone else's together (9 Dec 2026: no more Saya /
 * Semua orang tabs). The one action, a new visit, floats in the corner as a round button.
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
    <button type="button" className={css.noVisitsButton} onClick={onNew}><Plus size={20} aria-hidden />Buat kunjungan pertama</button>
  </section>;
}

export function HomeScreen({ me, profile, today, mine, everyone, onOpen, onNew, onAccount, onHistory }: {
  me: string; profile: HostingProfile; today: string; mine: Visit[]; everyone: Visit[];
  onOpen(id: string): void; onNew(): void; onAccount(): void; onHistory(): void;
}) {
  return <div className={`${app.screen} ${css.homeScreen}`}>
    <HomeHead profile={profile} today={today} onAccount={onAccount} onHistory={onHistory} />
    <Todo visits={mine} onOpen={onOpen} />
    {everyone.length > 0
      ? <section className={css.vsection} aria-label="Kunjungan yang akan datang">
        <h2 className={css.vlabel}>Kunjungan yang akan datang</h2>
        <ul className={css.vlist}>{everyone.map(visit => <VisitCard key={visit.id} visit={visit} today={today} owner={visit.owner === me ? "Kamu" : visit.owner} onOpen={onOpen} />)}</ul>
      </section>
      : <NoVisits onNew={onNew} />}
    {everyone.length > 0 && <button type="button" className={css.fab} aria-label="Kunjungan baru" onClick={onNew}><Plus size={28} aria-hidden /></button>}
  </div>;
}
