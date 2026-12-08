"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Building2, CalendarDays, Camera, CircleUserRound, Coffee, DoorOpen, ExternalLink, Globe, HandHeart, Handshake, ListChecks, LogOut, MapPin, MoreHorizontal, Plus, Send, Settings2, Share2, ShieldCheck, Sparkles, Trash2, Tv, UserRound, UserRoundPlus, Users, Utensils } from "lucide-react";
import { Ask, Detail, Empty, Group, LargeHead, Notices, Pick, RowButton, RowInfo, Segmented } from "@/components/hr/ui";
import bookingCss from "@/components/booking/booking.module.css";
import hr from "@/components/hr/hr.module.css";
import app from "@/components/hr/app.module.css";
import {
  GUEST_STATES, GUEST_WORD, MEAL_WORD, MINISITE_WORD, MODE_NOUN, parsePeople, PROTOTYPE_ME, PROTOTYPE_TODAY, guestCounts, isDone, logged, nextToSend, sampleVisits, stateCounts, sayDay, sayTime, sayTimes, visitFromDraft, visitStatus, waLink, type Draft, type GuestState, type Visit,
} from "@/lib/hosting/visit";
import { DEFAULT_OPTIONS, SECTIONS, sectionSummary, type SectionId } from "@/lib/hosting/fields";
import { guestKey, knownGuests } from "@/lib/hosting/directory";
import { isHostingManager } from "@/lib/hosting/access";
import { HostingAdmin } from "./HostingAdmin";
import { AddGuestSheet, DetailSheet, EditEventSheet, ExtrasSheet, GaSheet, GuestRow, NewVisitSheet, SendLink, TvSheet } from "./VisitSheets";
import { TvPair } from "./TvSlides";
import css from "./hosting.module.css";
import { GUEST_ICON, GuestStatus } from "./status";

type Tab = "saya" | "semua" | "admin" | "akun";
/** Prototype only: the two jobs to try. The real app reads the position from the employee's account. */
const PROTOTYPE_JOBS = ["Business Development", "HR & General Affair"];
type SheetKind = "acara" | "tambahan" | "tamu" | "ga" | "detail" | "tv";
type SheetState = { kind: "baru"; created: string | null } | { kind: SheetKind; id: string; section?: SectionId } | null;
type AskState = { title: string; message?: string; action: string; run(): void } | null;

const TABS: { key: Tab; label: string; Icon: typeof CalendarDays }[] = [
  { key: "saya", label: "Kunjungan", Icon: CalendarDays }, { key: "semua", label: "Semua", Icon: ListChecks }, { key: "admin", label: "Admin", Icon: ShieldCheck }, { key: "akun", label: "Akun", Icon: CircleUserRound },
];

const SECTION_ICON: Record<SectionId, ReactNode> = { latar: <Handshake size={20} />, selera: <Coffee size={20} />, ruang: <DoorOpen size={20} /> };

/**
 * Hosting, the prototype (8 Dec 2026): a phone app for office visits. The committee only fills in
 * the event and the guests; the rest is optional, and detail stays in the event in Journey Admin
 * (for complex events). Same look and parts as WG People. Visits live in memory here (nothing is
 * saved or sent); the real app will keep them in the event. The WhatsApp button is real.
 */
export function HostingApp({ me = PROTOTYPE_ME, today = PROTOTYPE_TODAY, initialVisits, initialPosition = PROTOTYPE_JOBS[0] }: { me?: string; today?: string; initialVisits?: Visit[]; initialPosition?: string }) {
  const [position, setPosition] = useState(initialPosition);
  // Admin appears by itself for HR and General Affair (their job in Journey), nobody is added by hand.
  const manager = isHostingManager({ position });
  const [visits, setVisits] = useState<Visit[]>(() => initialVisits ?? sampleVisits());
  const [tab, setTab] = useState<Tab>("saya");
  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"akan" | "selesai">("akan");
  const [sheet, setSheet] = useState<SheetState>(null);
  const [pickGuest, setPickGuest] = useState<{ visitId: string; guestId: string } | null>(null);
  const [ask, setAsk] = useState<AskState>(null);
  // The short-answer lists GA/HR keeps (relation, rooms); the admin part edits them.
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [toast, setToast] = useState<{ text: string; problem: boolean } | null>(null);
  const scrollAt = useRef<Partial<Record<Tab, number>>>({});

  useEffect(() => {
    if (!toast || toast.problem) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const say = (text: string, problem = false) => setToast({ text, problem });

  const open = openId ? visits.find(visit => visit.id === openId) ?? null : null;
  const mine = useMemo(() => visits.filter(visit => visit.owner === me), [visits, me]);
  // Everyone who has visited before, from every visit: a returning guest or company is not typed again.
  const known = useMemo(() => knownGuests(visits, today), [visits, today]);
  const byDate = (a: Visit, b: Visit) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);
  const upcoming = mine.filter(visit => !isDone(visit, today)).sort(byDate);
  const finished = mine.filter(visit => isDone(visit, today)).sort((a, b) => byDate(b, a));
  const everyone = [...visits].sort((a, b) => Number(isDone(a, today)) - Number(isDone(b, today)) || (isDone(a, today) ? byDate(b, a) : byDate(a, b)));

  const patch = (id: string, change: (visit: Visit) => Visit) => setVisits(list => list.map(visit => visit.id === id ? change(visit) : visit));
  const markSent = (visitId: string, guestId: string) => patch(visitId, visit => {
    const guest = visit.guests.find(item => item.id === guestId);
    if (!guest || guest.state !== "belum") return visit;
    return logged({ ...visit, guests: visit.guests.map(item => item.id === guestId ? { ...item, state: "terkirim" } : item) }, `Undangan dikirim ke ${guest.name}`);
  });
  const goTab = (next: Tab) => {
    if (next === tab && !openId) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    scrollAt.current[tab] = window.scrollY;
    setTab(next); setOpenId(null);
    window.requestAnimationFrame(() => window.scrollTo(0, scrollAt.current[next] ?? 0));
  };
  const create = (draft: Draft) => {
    const visit = visitFromDraft(draft, me);
    setVisits(list => [...list, visit]);
    setSheet({ kind: "baru", created: visit.id });
  };

  const visitRow = (visit: Visit, byOwner: boolean) => {
    const counts = stateCounts(visit);
    return <RowButton key={visit.id} icon={<CalendarDays size={20} />} title={visit.title} onClick={() => { scrollAt.current[tab] = window.scrollY; setOpenId(visit.id); window.scrollTo(0, 0); }}
      sub={<span className={css.subStack}><span>{sayDay(visit.date)} · {sayTime(visit.time)}{byOwner && visit.owner !== me ? ` · ${visit.owner}` : ""}</span>
        {visit.guests.length === 0 ? <span className={css.small}>Belum ada tamu</span>
          : <span className={css.pills}>{GUEST_STATES.filter(state => counts[state] > 0).map(state => <GuestStatus key={state} state={state} count={counts[state]} />)}</span>}</span>} />;
  };

  const newButton = <button type="button" className={css.cta} onClick={() => setSheet({ kind: "baru", created: null })}><Plus size={22} aria-hidden />Kunjungan baru</button>;

  let screen;
  if (open) screen = <VisitDetail visit={open} me={me} today={today} onBack={() => { setOpenId(null); window.requestAnimationFrame(() => window.scrollTo(0, scrollAt.current[tab] ?? 0)); }}
    onSent={markSent} onSheet={(kind, section) => setSheet({ kind, id: open.id, section })} onPick={guestId => setPickGuest({ visitId: open.id, guestId })} onAsk={setAsk} onSay={say} />;
  else if (tab === "saya") screen = <div className={app.screen}>
    <LargeHead title="Kunjungan" eyebrow={`Halo, ${me.split(" ")[0]}`} />
    {newButton}
    <Segmented<"akan" | "selesai"> label="Kunjungan saya" value={filter} onChange={setFilter}
      options={[{ value: "akan", label: "Akan datang", count: upcoming.length, unit: "kunjungan" }, { value: "selesai", label: "Selesai", count: finished.length, unit: "kunjungan" }]} />
    {(filter === "akan" ? upcoming : finished).length === 0
      ? <Empty icon={<CalendarDays size={32} aria-hidden />} title={filter === "akan" ? "Belum ada kunjungan" : "Belum ada yang selesai"}>
        {filter === "akan" ? "Tekan Kunjungan baru, isi acara dan tamunya, lalu kirim undangan." : "Kunjungan yang sudah lewat tampil di sini."}</Empty>
      : <Group icons>{(filter === "akan" ? upcoming : finished).map(visit => visitRow(visit, false))}</Group>}
  </div>;
  else if (tab === "semua") screen = <div className={app.screen}>
    <LargeHead title="Semua" lead="Kunjungan semua orang di kantor, supaya tidak bentrok." />
    <Group icons>{everyone.map(visit => visitRow(visit, true))}</Group>
  </div>;
  else if (tab === "admin" && manager) screen = <HostingAdmin visits={visits} today={today} options={options} onOptions={setOptions} onSay={say}
    onOpen={id => { scrollAt.current[tab] = window.scrollY; setOpenId(id); window.scrollTo(0, 0); }} />;
  else screen = <div className={app.screen}>
    <LargeHead title="Akun" />
    <Group note={manager ? "Jabatanmu HR/General Affair, jadi menu Admin muncul otomatis." : undefined}>
      <RowInfo icon={<UserRound size={20} />} title="Masuk sebagai" value={me} /><RowInfo title="Jabatan" value={position} /></Group>
    <Segmented<string> label="Coba jabatan (hanya di prototipe)" value={position} onChange={setPosition} options={PROTOTYPE_JOBS.map(job => ({ value: job, label: job }))} />
    <p className={css.small}>Hanya di prototipe. Di aplikasi sebenarnya jabatan diambil dari akun Journey, dan menu Admin muncul sendiri untuk HR dan General Affair.</p>
    <Group note="Untuk acara yang rumit (jadwal beberapa hari, makan, foto, survei), buka acaranya di Admin Journey.">
      <RowButton icon={<Settings2 size={20} />} title="Buka Admin Journey" onClick={() => say("Prototipe: ini akan membuka Admin Journey.")} />
    </Group>
    <Group><RowButton danger chevron={false} icon={<LogOut size={20} />} title="Keluar" onClick={() => setAsk({ title: "Keluar dari Hosting?", action: "Keluar", run: () => say("Prototipe: kamu keluar.") })} /></Group>
  </div>;

  const sheetVisit = sheet && sheet.kind !== "baru" ? visits.find(visit => visit.id === sheet.id) ?? null : null;
  const sheetSection = sheet && sheet.kind === "detail" ? SECTIONS.find(section => section.id === sheet.section) ?? null : null;
  const pickVisit = pickGuest ? visits.find(visit => visit.id === pickGuest.visitId) : undefined;
  const pickedGuest = pickVisit?.guests.find(guest => guest.id === pickGuest?.guestId);

  return <div className={`${bookingCss.app} ${hr.bk} ${hr.shell} ${css.theme}`}>
    <div className={hr.statusCover} aria-hidden />
    <main id="wg-main" className={hr.main}>{screen}</main>
    <nav id="wg-nav" className={hr.tabbar} aria-label="Menu utama"><div className={`${hr.tabbarInner} ${css.tabs}`}>
      {TABS.filter(({ key }) => key !== "admin" || manager).map(({ key, label, Icon }) => <button key={key} type="button" className={`${hr.tab} ${css.tabButton}`} aria-current={key === tab ? "page" : undefined} onClick={() => goTab(key)}>
        <span className={hr.tabIcon}><Icon size={22} strokeWidth={key === tab ? 2.4 : 1.9} aria-hidden /></span>{label}
      </button>)}
    </div></nav>
    <div id="wg-layer" />

    {sheet?.kind === "baru" && <NewVisitSheet me={me} known={known} created={sheet.created ? visits.find(visit => visit.id === sheet.created) ?? null : null}
      onCreate={create} onSent={markSent} onClose={() => setSheet(null)} onOpen={id => { setSheet(null); setTab("saya"); setOpenId(id); window.scrollTo(0, 0); }} />}
    {sheet?.kind === "acara" && sheetVisit && <EditEventSheet visit={sheetVisit} onClose={() => setSheet(null)}
      onSave={event => { patch(sheetVisit.id, visit => logged({ ...visit, ...event, title: event.title.trim(), place: event.place.trim() || visit.place, pic: event.pic.trim() || visit.pic }, "Acara diubah")); setSheet(null); say("Acara disimpan."); }} />}
    {sheet?.kind === "ga" && sheetVisit && <GaSheet visit={sheetVisit} gaGroup={options.gaGroup} onClose={() => setSheet(null)} onSay={say} onSent={() => patch(sheetVisit.id, visit => visit.gaSent ? visit : logged({ ...visit, gaSent: true }, "Tim GA diberi tahu"))} />}
    {sheet?.kind === "tv" && sheetVisit && <TvSheet visit={sheetVisit} onClose={() => setSheet(null)}
      onSave={tv => { patch(sheetVisit.id, visit => logged({ ...visit, tv }, "Layar TV diubah")); setSheet(null); say("Layar TV disimpan."); }} />}
    {sheet?.kind === "tambahan" && sheetVisit && <ExtrasSheet visit={sheetVisit} onClose={() => setSheet(null)}
      onSave={extras => { patch(sheetVisit.id, visit => logged({ ...visit, ...extras }, "Tambahan diubah")); setSheet(null); say("Tambahan disimpan."); }} />}
    {sheet?.kind === "detail" && sheetVisit && sheetSection && <DetailSheet key={sheetSection.id} visit={sheetVisit} section={sheetSection} options={options} onClose={() => setSheet(null)}
      onSave={details => { patch(sheetVisit.id, visit => logged({ ...visit, details }, `Detail ${sheetSection.title.toLowerCase()} diubah`)); setSheet(null); say("Detail disimpan."); }} />}
    {sheet?.kind === "tamu" && sheetVisit && <AddGuestSheet mode={sheetVisit.mode} known={known} taken={new Set(sheetVisit.guests.map(guest => guestKey(sheetVisit.mode, guest.phone, guest.name)))} onClose={() => setSheet(null)}
      onSave={guest => { patch(sheetVisit.id, visit => logged({ ...visit, guests: [...visit.guests, { id: `g${visit.guests.length + 1}-${Date.now().toString(36)}`, name: guest.name.trim(), phone: guest.phone.trim(), state: "belum", ...(visit.mode === "perusahaan" ? { contact: guest.contact?.trim() || undefined, people: parsePeople(guest.people) } : {}) }] }, `${guest.name.trim()} ditambahkan sebagai tamu`)); setSheet(null); say("Tamu ditambahkan."); }} />}

    {pickGuest && pickVisit && pickedGuest && <Pick title={pickedGuest.name} onCancel={() => setPickGuest(null)}
      options={[
        ...(pickVisit.minisite === "lengkap" ? [{ value: "dibuka" as const, label: "Tandai sudah dibuka", sub: "Simulasi prototipe: tamu membuka halamannya" }] : []),
        { value: "hadir", label: "Tandai hadir", sub: "Simulasi prototipe: tamu check-in di lobi" },
        { value: "hapus", label: `Hapus ${MODE_NOUN[pickVisit.mode].toLowerCase()}` },
      ]}
      onPick={value => {
        const { visitId, guestId } = pickGuest; setPickGuest(null);
        if (value === "hapus") setAsk({ title: `Hapus ${pickedGuest.name}?`, message: "Tamu ini tidak lagi terdaftar di kunjungan.", action: "Hapus", run: () => patch(visitId, visit => logged({ ...visit, guests: visit.guests.filter(guest => guest.id !== guestId) }, `${pickedGuest.name} dihapus dari tamu`)) });
        else patch(visitId, visit => logged({ ...visit, guests: visit.guests.map(guest => guest.id === guestId ? { ...guest, state: value } : guest) }, value === "hadir" ? `${pickedGuest.name} tiba` : `${pickedGuest.name} membuka halaman`));
      }} />}
    {ask && <Ask title={ask.title} message={ask.message} action={ask.action} danger onCancel={() => setAsk(null)} onAction={() => { ask.run(); setAsk(null); }} />}
    <Notices spoken={toast && !toast.problem ? toast.text : ""} toast={toast} onClose={() => setToast(null)} />
  </div>;
}

function VisitDetail({ visit, me, today, onBack, onSent, onSheet, onPick, onAsk, onSay }: {
  visit: Visit; me: string; today: string; onBack(): void; onSent(visitId: string, guestId: string): void;
  onSheet(kind: SheetKind, section?: SectionId): void; onPick(guestId: string): void; onAsk(ask: AskState): void; onSay(text: string): void;
}) {
  const mineVisit = visit.owner === me, done = isDone(visit, today);
  const [filter, setFilter] = useState<GuestState | null>(null);
  const counts = guestCounts(visit);
  const shown = filter ? visit.guests.filter(guest => guest.state === filter) : visit.guests;
  // The extras can be long sentences: their value goes under the title, not beside it.
  const sheetRow = (kind: "acara" | "tambahan", { value, ...props }: { icon: ReactNode; title: string; value?: ReactNode }) => {
    const parts = kind === "tambahan" ? { ...props, sub: value } : { ...props, value };
    return mineVisit ? <RowButton {...parts} onClick={() => onSheet(kind)} /> : <RowInfo {...parts} />;
  };
  return <Detail title="Kunjungan" onBack={onBack} action={mineVisit && !done ? <button type="button" className={`${app.barText} ${app.barStrong}`} onClick={() => onSheet("acara")}>Ubah</button> : undefined}>
    <div className={css.stack}>
      <header className={css.summary}>
        <h2 className={css.summaryTitle}>{visit.title}</h2>
        <p className={css.summaryLine}>{sayDay(visit.date)} · {sayTimes(visit.time, visit.endTime)} · {visit.place}</p>
      </header>

      {!mineVisit && <p className={css.small}>Dibuat oleh {visit.owner}. Hanya pembuatnya yang bisa mengubah dan mengirim undangan.</p>}

      <ResultCard visit={visit} today={today} canSend={mineVisit && !done} filter={filter} onFilter={setFilter} onSent={onSent} />

      {filter && <p className={css.filterNote}><span>Menampilkan: {GUEST_WORD[filter]}</span><button type="button" className={css.textButton} onClick={() => setFilter(null)}>Tampilkan semua</button></p>}
      <Group label={`${MODE_NOUN[visit.mode]} (${counts.total})`} note={counts.total === 0 ? `Belum ada ${MODE_NOUN[visit.mode].toLowerCase()}. Tambahkan supaya undangan bisa dikirim.` : undefined}>
        {shown.map(guest => <GuestRow key={guest.id} guest={guest} trailing={mineVisit && !done
          ? <span className={css.trail}><SendLink visit={visit} guest={guest} onSent={guestId => onSent(visit.id, guestId)} />
            <button type="button" className={css.more} aria-label={`Lainnya untuk ${guest.name}`} onClick={() => onPick(guest.id)}><MoreHorizontal size={20} aria-hidden /></button></span>
          : undefined} />)}
        {!filter && mineVisit && !done && counts.total < 10 && <RowButton icon={<UserRoundPlus size={20} />} title={`Tambah ${MODE_NOUN[visit.mode].toLowerCase()}`} onClick={() => onSheet("tamu")} />}
      </Group>

      <Group label="Acara" icons>
        {sheetRow("acara", { icon: <CalendarDays size={20} />, title: "Waktu", value: `${sayDay(visit.date)}, ${sayTimes(visit.time, visit.endTime)}` })}
        {sheetRow("acara", { icon: <MapPin size={20} />, title: "Tempat", value: visit.place })}
        {sheetRow("acara", { icon: <UserRound size={20} />, title: "Penanggung jawab", value: visit.pic })}
        <RowInfo icon={<Globe size={20} />} title="Halaman undangan" value={MINISITE_WORD[visit.minisite]} />
      </Group>

      <Group label="Layar TV di lobi" note="Sambutan saat tamu datang, terima kasih setelah selesai. Diisi otomatis dari kunjungan.">
        <div className={css.tvCard}><TvPair visit={visit} /></div>
        {mineVisit ? <RowButton icon={<Tv size={20} />} title="Ubah layar TV" onClick={() => onSheet("tv")} /> : <RowInfo icon={<Tv size={20} />} title="Layar TV" value="Dibuat otomatis" />}
      </Group>

      <Group label="Tambahan (boleh dikosongkan)" icons>
        {visit.mode === "orang" && sheetRow("tambahan", { icon: <Building2 size={20} />, title: "Perusahaan tamu", value: visit.company || "Belum diisi" })}
        {sheetRow("tambahan", { icon: <Users size={20} />, title: "Pendamping tamu", value: visit.companions || "Belum diisi" })}
        {sheetRow("tambahan", { icon: <HandHeart size={20} />, title: "Tujuan kunjungan", value: visit.purpose || "Belum diisi" })}
        {sheetRow("tambahan", { icon: <Sparkles size={20} />, title: "Kunjungan pertama", value: visit.firstVisit === "ya" ? "Ya" : visit.firstVisit === "tidak" ? "Tidak" : "Belum diisi" })}
        {sheetRow("tambahan", { icon: <Utensils size={20} />, title: "Makanan", value: [visit.meal === "tidak" ? "" : MEAL_WORD[visit.meal], visit.mealNote].filter(Boolean).join(", ") || "Belum diisi" })}
      </Group>

      <Group label="Detail untuk tim GA (boleh dikosongkan)" icons note={mineVisit ? "Untuk tamu penting: latar, selera, dan ruang. Yang kosong ditulis “-” di pesan untuk GA." : undefined}>
        {SECTIONS.map(section => {
          const parts = { icon: SECTION_ICON[section.id], title: section.title, sub: sectionSummary(visit.details, section) };
          return mineVisit ? <RowButton key={section.id} {...parts} onClick={() => onSheet("detail", section.id)} /> : <RowInfo key={section.id} {...parts} />;
        })}
      </Group>

      {mineVisit && !done && <Group label="Tim GA" note="Pesannya berformat sama dengan form request hosting. Kamu memilih grup GA di WhatsApp.">
        <RowButton icon={<Send size={20} />} title="Kirim info hosting ke GA" value={visit.gaSent ? "Sudah dibuka di WhatsApp" : "Belum"} onClick={() => onSheet("ga")} />
      </Group>}

      <Group label="Setelah kunjungan" icons note={done ? undefined : "Terbuka setelah hari kunjungan."}>
        {(["Foto kunjungan", "Terima kasih dan survei", "Bagikan galeri ke tamu"] as const).map((title, index) => {
          const icon = [<Camera key="c" size={20} />, <HandHeart key="h" size={20} />, <Share2 key="s" size={20} />][index];
          return done && mineVisit ? <RowButton key={title} icon={icon} title={title} onClick={() => onSay("Prototipe: bagian ini dibuat setelah tampilan disetujui.")} />
            : <RowInfo key={title} icon={icon} title={title} value={done ? undefined : "Belum"} />;
        })}
      </Group>

      {mineVisit && <Group note="Untuk acara yang rumit: jadwal beberapa hari, makan per sesi, foto, survei, dan banyak tamu.">
        <RowButton icon={<ExternalLink size={20} />} title="Pengaturan lengkap di Admin" onClick={() => onSay("Prototipe: ini akan membuka acara ini di Admin Journey.")} />
      </Group>}
      {mineVisit && !done && <Group><RowButton danger chevron={false} icon={<Trash2 size={20} />} title="Batalkan kunjungan"
        onClick={() => onAsk({ title: "Batalkan kunjungan ini?", message: "Tamu yang sudah dikirimi undangan tidak diberi tahu otomatis.", action: "Batalkan kunjungan", run: () => onSay("Prototipe: kunjungan dibatalkan.") })} /></Group>}
    </div>
  </Detail>;
}

/** Where the invitations stand: one bar, four counts (each one filters the guest list), and the next send. */
function ResultCard({ visit, today, canSend, filter, onFilter, onSent }: {
  visit: Visit; today: string; canSend: boolean; filter: GuestState | null; onFilter(state: GuestState | null): void; onSent(visitId: string, guestId: string): void;
}) {
  const counts = stateCounts(visit), total = visit.guests.length, status = visitStatus(visit, today);
  const next = canSend ? nextToSend(visit) : null;
  // Only the full invitation is a page of its own for each guest, so only it can tell "Dibuka".
  const states = visit.minisite === "lengkap" ? GUEST_STATES : GUEST_STATES.filter(state => state !== "dibuka");
  return <section className={css.result} aria-label="Hasil undangan">
    <div className={css.resultTop}>
      <h3 className={css.resultTitle}>Hasil undangan</h3>
      <p className={css.resultLine}>{total === 0 ? "Belum ada tamu." : status.word}</p>
    </div>
    {total > 0 && <div className={css.chips}>{states.map(state => {
      const Icon = GUEST_ICON[state];
      return <button key={state} type="button" className={`${css.chip} ${css[`tile_${state}`]}`} aria-pressed={filter === state} disabled={counts[state] === 0}
        onClick={() => onFilter(filter === state ? null : state)}>
        <Icon size={14} aria-hidden /><strong>{counts[state]}</strong>{GUEST_WORD[state]}
      </button>;
    })}</div>}
    {next && <a className={css.cta} href={waLink(visit, next) ?? undefined} target="_blank" rel="noopener noreferrer" onClick={() => onSent(visit.id, next.id)}>Kirim ke {next.name}</a>}
    {next && <p className={`${css.small} ${css.center}`}>WhatsApp terbuka dengan pesan yang sudah siap. Tiap tamu dikirim sendiri.</p>}
  </section>;
}
