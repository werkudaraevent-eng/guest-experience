"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Building2, CalendarDays, Coffee, DoorOpen, HandHeart, Handshake, LogOut, MapPin, Send, Settings2, Share2, ShieldCheck, Sparkles, Trash2, Tv, UserRound, Users, Utensils } from "lucide-react";
import { Ask, Detail, Empty, Group, Notices, Pick, RowButton, RowInfo, Segmented } from "@/components/hr/ui";
import bookingCss from "@/components/booking/booking.module.css";
import hr from "@/components/hr/hr.module.css";
import {
  MODE_NOUN, parsePeople, PROTOTYPE_ME, PROTOTYPE_TODAY, isDone, logged, prototypeVisits, sayDay, sayTimes, visitFromDraft, type Draft, type Visit,
} from "@/lib/hosting/visit";
import { DEFAULT_OPTIONS, NO_DETAILS, SECTIONS, sectionSummary, type Details, type HostingOptions, type SectionId } from "@/lib/hosting/fields";
import { mealLine, type MealOption } from "@/lib/hosting/meals";
import { sampleRooms, SAMPLE_ROOMS, visitSlot } from "@/lib/hosting/rooms";
import type { RoomsLoader } from "./VenuePicker";
import { guestKey, knownGuests } from "@/lib/hosting/directory";
import { isHostingManager } from "@/lib/hosting/access";
import { prototypeProfile, type HostingProfile } from "@/lib/hosting/profile";
import { praWamPath } from "@/lib/routes";
import { errorText } from "@/components/pra-wam/api";
import type { PatchVisitInput } from "@/lib/hosting/schemas";
import { HostingAdmin } from "./HostingAdmin";
import type { HostingSync } from "./sync";
import { AddGuestSheet, DetailSheet, EditEventSheet, ExtrasSheet, GaSheet, GuestsSheet, InvitePageSheet, NewVisitSheet, TvSheet, type NewExtras } from "./VisitSheets";
import { asTheme, THEME_COOKIE, themeColors, themeLabels, THEMES, type Theme } from "@/lib/hr/theme";
import { Avatar, HomeScreen, VisitCard, VisitGroups, type HomeCalendar } from "./HomeScreen";
import { monthOf } from "@/lib/hosting/calendar";
import { InviteCard } from "./InviteCard";
import { TvPair } from "./TvSlides";
import { VisitPhotos, type PhotosApi } from "./VisitPhotos";
import css from "./hosting.module.css";

/** The screens: the home, every visit to come (Lihat semua), the account (the avatar), the finished visits (Riwayat), and for HR/GA the admin. No bottom menu. */
type Page = "beranda" | "semua" | "akun" | "riwayat" | "admin";
/** Prototype only: the two jobs to try. The real app reads the position from the employee's account. */
const PROTOTYPE_JOBS = ["Business Development", "HR & General Affair"];
type SheetKind = "acara" | "tambahan" | "tamu" | "ga" | "detail" | "tv" | "daftar" | "undangan";
type SheetState = { kind: "baru"; created: string | null } | { kind: SheetKind; id: string; section?: SectionId } | null;
type AskState = { title: string; message?: string; action: string; run(): void } | null;

/** The prototype's lists: the made-up rooms of the plan ticked, so the room picker shows (10 Dec 2026). */
const PROTOTYPE_OPTIONS: HostingOptions = { ...DEFAULT_OPTIONS, venueRooms: SAMPLE_ROOMS.map(room => room.id) };
/** The prototype's rooms, made up, with one booked during any visit. Kept outside the app so it stays one function. */
const prototypeRooms: RoomsLoader = async slot => sampleRooms(slot ? visitSlot(slot) : null);

const SECTION_ICON: Record<SectionId, ReactNode> = { latar: <Handshake size={20} />, selera: <Coffee size={20} />, ruang: <DoorOpen size={20} /> };

/**
 * Hosting, the prototype (8 Dec 2026): a phone app for office visits. The committee only fills in
 * the event and the guests; the rest is optional, and detail stays in the event in Journey Admin
 * (for complex events). Same look and parts as WG People. Visits live in memory here (nothing is
 * saved or sent); the real app will keep them in the event. The WhatsApp button is real.
 */
export function HostingApp({ me = PROTOTYPE_ME, today = PROTOTYPE_TODAY, initialVisits, initialPosition = PROTOTYPE_JOBS[0], initialOptions, manager: managerFromServer, sync, profile: profileFromServer, theme: initialTheme = "terang" }: {
  me?: string; today?: string; initialVisits?: Visit[]; initialPosition?: string; initialOptions?: HostingOptions;
  /** The signed-in account as it is kept (the real app, and the prototype when someone is signed in); else a made-up person. */
  profile?: HostingProfile;
  /** Terang or Gelap on this device (cookie wg_tema, shared with WG People, read by the server). */
  theme?: Theme;
  /** The real app: whether this person runs Admin (the server decides) and how to reach the server. Without them, the prototype. */
  manager?: boolean; sync?: HostingSync;
}) {
  const [position, setPosition] = useState(initialPosition);
  const profile = profileFromServer ?? prototypeProfile(me, position);
  // Admin appears by itself for HR and General Affair (their job in Journey), nobody is added by hand.
  const manager = managerFromServer ?? isHostingManager({ position });
  const [visits, setVisits] = useState<Visit[]>(() => initialVisits ?? prototypeVisits());
  const [page, setPage] = useState<Page>("beranda");
  // The home's calendar and the full list's filter live here, so they stay as they were after a visit is opened and closed.
  const [calendar, setCalendar] = useState<HomeCalendar>(() => ({ month: monthOf(today), day: null }));
  const [only, setOnly] = useState<"semua" | "saya">("semua");
  const [theme, setTheme] = useState<Theme>(() => asTheme(initialTheme));
  const [openId, setOpenId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [pickGuest, setPickGuest] = useState<{ visitId: string; guestId: string } | null>(null);
  const [ask, setAsk] = useState<AskState>(null);
  // The short-answer lists GA/HR keeps (relation, rooms); the admin part edits them.
  const [options, setOptions] = useState(() => initialOptions ?? (sync ? DEFAULT_OPTIONS : PROTOTYPE_OPTIONS));
  // The floor plan's rooms and their bookings: from the server, or made up in the prototype.
  const loadRooms: RoomsLoader = sync?.rooms ?? prototypeRooms;
  const creating = useRef(false);
  const [toast, setToast] = useState<{ text: string; problem: boolean } | null>(null);
  const scrollAt = useRef<Partial<Record<Page, number>>>({});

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
  // Everyone's visits still to come, so two people do not book the same day without knowing.
  const everyoneUpcoming = visits.filter(visit => !isDone(visit, today)).sort(byDate);

  const patch = (id: string, change: (visit: Visit) => Visit) => setVisits(list => list.map(visit => visit.id === id ? change(visit) : visit));
  /**
   * A change shows at once; with a server (the real app) it is also sent, and the visit becomes what
   * the server answers. A refusal puts the visit back as it was and says why (a stranger's visit, a
   * guest who is gone, no network).
   */
  const commit = (id: string, change: (visit: Visit) => Visit, remote: PatchVisitInput) => {
    const before = visits.find(visit => visit.id === id);
    patch(id, change);
    if (!sync) return;
    sync.change(id, remote).then(
      saved => setVisits(list => list.map(visit => visit.id === id ? saved : visit)),
      problem => { if (before) setVisits(list => list.map(visit => visit.id === id ? before : visit)); say(errorText(problem), true); },
    );
  };
  const markSent = (visitId: string, guestId: string) => {
    const guest = visits.find(visit => visit.id === visitId)?.guests.find(item => item.id === guestId);
    if (!guest || guest.state !== "belum") return;
    commit(visitId, visit => logged({ ...visit, guests: visit.guests.map(item => item.id === guestId ? { ...item, state: "terkirim" } : item) }, `Undangan dikirim ke ${guest.name}`), { kind: "guest-sent", guestId });
  };
  const cancel = (id: string) => {
    const before = visits;
    setVisits(list => list.filter(visit => visit.id !== id)); setOpenId(null);
    window.requestAnimationFrame(() => window.scrollTo(0, scrollAt.current[page] ?? 0));
    if (!sync) { say("Kunjungan dibatalkan."); return; }
    sync.change(id, { kind: "cancel" }).then(() => say("Kunjungan dibatalkan."), problem => { setVisits(before); say(errorText(problem), true); });
  };
  const saveOptions = (next: HostingOptions) => {
    const before = options;
    setOptions(next);
    sync?.saveOptions(next).then(saved => setOptions(saved), problem => { setOptions(before); say(errorText(problem), true); });
  };
  /** Akun → Tampilan: at once on this page (no reload), and remembered for the next visit and for WG People. */
  const changeTheme = (next: Theme) => {
    setTheme(next);
    document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    const root = document.getElementById("wg-tema");
    if (root) root.dataset.tema = next;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeColors[next]);
  };
  const go = (next: Page) => {
    scrollAt.current[page] = window.scrollY;
    setPage(next); setOpenId(null);
    window.requestAnimationFrame(() => window.scrollTo(0, next === "beranda" ? scrollAt.current.beranda ?? 0 : 0));
  };
  const openVisit = (id: string) => { scrollAt.current[page] = window.scrollY; setOpenId(id); window.scrollTo(0, 0); };
  /**
   * A hosting request (12 Dec 2026): the visit is made from the first step, then what the later steps hold (companions,
   * purpose, food, details) is saved on it in turn, so the visit is complete before the invitations are sent.
   */
  const create = (draft: Draft, extras: NewExtras, details: Details) => {
    const hasDetails = Object.values(details).some(value => value);
    if (!sync) {
      const visit = { ...visitFromDraft(draft, me), ...extras, ...(hasDetails ? { details: { ...NO_DETAILS, ...details } } : {}) };
      setVisits(list => [...list, visit]);
      setSheet({ kind: "baru", created: visit.id });
      return;
    }
    if (creating.current) return;
    creating.current = true;
    sync.create(draft)
      .then(visit => sync.change(visit.id, { kind: "extras", ...extras }))
      .then(visit => hasDetails ? sync.change(visit.id, { kind: "details", details }) : visit)
      .then(
        visit => { setVisits(list => [...list.filter(item => item.id !== visit.id), visit]); setSheet({ kind: "baru", created: visit.id }); },
        problem => say(errorText(problem), true),
      ).finally(() => { creating.current = false; });
  };

  let screen;
  if (open) screen = <VisitDetail visit={open} me={me} today={today} onBack={() => { setOpenId(null); window.requestAnimationFrame(() => window.scrollTo(0, scrollAt.current[page] ?? 0)); }}
    onSent={markSent} onSheet={(kind, section) => setSheet({ kind, id: open.id, section })} onAsk={setAsk} onSay={say} onCancel={() => cancel(open.id)}
    canPhotos={open.owner === me || manager} photos={sync?.photos} meals={options.meals} />;
  else if (page === "beranda") screen = <HomeScreen me={me} profile={profile} today={today} mine={upcoming} everyone={everyoneUpcoming} onOpen={openVisit}
    calendar={calendar} onCalendar={setCalendar}
    onNew={() => setSheet({ kind: "baru", created: null })} onAccount={() => go("akun")} onHistory={() => go("riwayat")} onAll={next => { setOnly(next); go("semua"); }} />;
  else if (page === "semua") {
    const listed = only === "saya" ? upcoming : everyoneUpcoming;
    screen = <Detail title="Akan datang" onBack={() => go("beranda")}>
      <div className={css.stack}>
        <Segmented<"semua" | "saya"> label="Kunjungan yang ditampilkan" value={only} onChange={setOnly}
          options={[{ value: "semua", label: "Semua", count: everyoneUpcoming.length }, { value: "saya", label: "Kunjunganmu", count: upcoming.length }]} />
        {listed.length === 0
          ? <Empty icon={<CalendarDays size={32} aria-hidden />} title={only === "saya" ? "Belum ada kunjunganmu" : "Belum ada kunjungan"}>Kunjungan yang akan datang tampil di sini.</Empty>
          : <VisitGroups visits={listed} me={me} today={today} onOpen={openVisit} />}
      </div>
    </Detail>;
  }
  else if (page === "riwayat") screen = <Detail title="Riwayat" onBack={() => go("beranda")}>
    <div className={css.stack}>
      <p className={css.small}>Kunjunganmu yang sudah lewat, yang terbaru di atas.</p>
      {finished.length === 0
        ? <Empty icon={<CalendarDays size={32} aria-hidden />} title="Belum ada yang selesai">Kunjungan yang sudah lewat tampil di sini.</Empty>
        : <ul className={css.vlist}>{finished.map(visit => <VisitCard key={visit.id} visit={visit} today={today} onOpen={openVisit} />)}</ul>}
    </div>
  </Detail>;
  else if (page === "admin" && manager) screen = <Detail title="Admin" onBack={() => go("akun")}>
    <HostingAdmin visits={visits} today={today} options={options} onOptions={saveOptions} onSay={say} onOpen={openVisit} real={!!sync} loadRooms={loadRooms} />
  </Detail>;
  else screen = <Detail title="Akun" onBack={() => go("beranda")}>
    <div className={css.stack}>
      <div className={css.profile}><Avatar name={profile.name} photo={profile.photo} size="large" /><div><p className={css.profileName}>{profile.name}</p><p className={css.small}>{[profile.position, profile.department].filter(Boolean).join(" · ")}</p></div></div>
      <Group label="Profil">
        <RowInfo title="Nama lengkap" value={profile.name} />
        {profile.nickname && <RowInfo title="Nama panggilan" value={profile.nickname} />}
        {profile.position && <RowInfo title="Jabatan" value={profile.position} />}
        {profile.department && <RowInfo title="Departemen" value={profile.department} />}
        <RowInfo title="Peran di Hosting" value={manager ? "Pengelola (HR/GA)" : "Pembuat kunjungan"} />
      </Group>
      <Group icons note="Satu akun untuk WAM, Booking, WG People, Coffee, dan Hosting. Data diri diatur HR di Data karyawan.">
        <RowButton icon={<UserRound size={20} />} title="Profil akun" sub="Ubah foto profil" onClick={() => { if (sync) window.location.assign(praWamPath.account); else say("Prototipe: ini akan membuka profil akun WAM."); }} />
      </Group>
      {manager && <Group label="HR dan General Affair" icons note="Jabatanmu HR/General Affair, jadi Admin muncul otomatis. Untuk acara yang rumit (jadwal beberapa hari, makan, foto, survei), buka acaranya di Admin Journey.">
        <RowButton icon={<ShieldCheck size={20} />} title="Admin Hosting" sub="Semua kunjungan, unduh BEO, dan pengaturan" onClick={() => go("admin")} />
        <RowButton icon={<Settings2 size={20} />} title="Pengaturan lengkap di Admin Journey" onClick={() => say("Prototipe: ini akan membuka Admin Journey.")} />
      </Group>}
      <div className={css.themeBlock}>
        <h2 className={css.sectionTitle}>Tampilan</h2>
        <Segmented<Theme> label="Tampilan" value={theme} onChange={changeTheme} options={THEMES.map(value => ({ value, label: themeLabels[value] }))} />
      </div>
      {!sync && !profileFromServer && <>
        <Segmented<string> label="Coba jabatan (hanya di prototipe)" value={position} onChange={setPosition} options={PROTOTYPE_JOBS.map(job => ({ value: job, label: job }))} />
        <p className={css.small}>Hanya di prototipe. Di aplikasi sebenarnya jabatan diambil dari akun Journey, dan Admin muncul sendiri untuk HR dan General Affair.</p>
      </>}
      <Group><RowButton danger chevron={false} icon={<LogOut size={20} />} title="Keluar" onClick={() => setAsk({ title: "Keluar dari Hosting?", action: "Keluar", run: () => { if (sync) void sync.signOut(); else say("Prototipe: kamu keluar."); } })} /></Group>
    </div>
  </Detail>;

  const sheetVisit = sheet && sheet.kind !== "baru" ? visits.find(visit => visit.id === sheet.id) ?? null : null;
  const sheetSection = sheet && sheet.kind === "detail" ? SECTIONS.find(section => section.id === sheet.section) ?? null : null;
  const pickVisit = pickGuest ? visits.find(visit => visit.id === pickGuest.visitId) : undefined;
  const pickedGuest = pickVisit?.guests.find(guest => guest.id === pickGuest?.guestId);

  return <div className={`${bookingCss.app} ${hr.bk} ${hr.shell} ${css.theme}`}>
    <div className={hr.statusCover} aria-hidden />
    <main id="wg-main" className={`${hr.main} ${css.mainFlat}`}>{screen}</main>
    <div id="wg-layer" />

    {sheet?.kind === "baru" && <NewVisitSheet me={me} known={known} created={sheet.created ? visits.find(visit => visit.id === sheet.created) ?? null : null} meals={options.meals} options={options} rooms={loadRooms}
      onCreate={create} onSent={markSent} onClose={() => setSheet(null)} onOpen={id => { setSheet(null); setPage("beranda"); setOpenId(id); window.scrollTo(0, 0); }} />}
    {sheet?.kind === "acara" && sheetVisit && <EditEventSheet visit={sheetVisit} onClose={() => setSheet(null)}
      onSave={event => {
        const next = { title: event.title.trim(), date: event.date, time: event.time, endTime: event.endTime, place: event.place.trim() || sheetVisit.place, pic: event.pic.trim() || sheetVisit.pic };
        commit(sheetVisit.id, visit => logged({ ...visit, ...next }, "Acara diubah"), { kind: "event", ...next }); setSheet(null); say("Acara disimpan.");
      }} />}
    {sheet?.kind === "ga" && sheetVisit && <GaSheet visit={sheetVisit} gaGroup={options.gaGroup} onClose={() => setSheet(null)} onSay={say} onSent={() => { if (!sheetVisit.gaSent) commit(sheetVisit.id, visit => logged({ ...visit, gaSent: true }, "Tim GA diberi tahu"), { kind: "ga" }); }} />}
    {sheet?.kind === "tv" && sheetVisit && <TvSheet visit={sheetVisit} canPhoto upload={sync ? blob => sync.uploadPhoto(sheetVisit.id, blob) : undefined} onDiscard={sync ? srcs => void sync.discardPhotos(sheetVisit.id, srcs) : undefined} onClose={() => setSheet(null)}
      onSave={tv => { commit(sheetVisit.id, visit => logged({ ...visit, tv }, "Layar TV diubah"), { kind: "tv", tv: { design: tv.design, name: tv.name ?? "", note: tv.note ?? "", lead: tv.lead ?? "", thanksName: tv.thanksName ?? "", thanksNote: tv.thanksNote ?? "", thanks: tv.thanks ?? "", photo: tv.photo ?? "", thanksOn: tv.thanksOn, thanksMin: tv.thanksMin, theme: tv.theme, layout: tv.layout, photos: tv.photos } }); setSheet(null); say("Layar TV disimpan."); }} />}
    {sheet?.kind === "daftar" && sheetVisit && <GuestsSheet visit={sheetVisit} canEdit={sheetVisit.owner === me && !isDone(sheetVisit, today)} onSent={markSent}
      onMore={guestId => setPickGuest({ visitId: sheetVisit.id, guestId })} onAdd={() => setSheet({ kind: "tamu", id: sheetVisit.id })} onClose={() => setSheet(null)} />}
    {sheet?.kind === "undangan" && sheetVisit && <InvitePageSheet visit={sheetVisit} onClose={() => setSheet(null)} />}
    {sheet?.kind === "tambahan" && sheetVisit && <ExtrasSheet visit={sheetVisit} meals={options.meals} onClose={() => setSheet(null)}
      onSave={extras => { commit(sheetVisit.id, visit => logged({ ...visit, ...extras }, "Tambahan diubah"), { kind: "extras", ...extras }); setSheet(null); say("Tambahan disimpan."); }} />}
    {sheet?.kind === "detail" && sheetVisit && sheetSection && <DetailSheet key={sheetSection.id} visit={sheetVisit} section={sheetSection} options={options} rooms={loadRooms} onClose={() => setSheet(null)}
      onSave={details => { commit(sheetVisit.id, visit => logged({ ...visit, details }, `Detail ${sheetSection.title.toLowerCase()} diubah`), { kind: "details", details }); setSheet(null); say("Detail disimpan."); }} />}
    {sheet?.kind === "tamu" && sheetVisit && <AddGuestSheet mode={sheetVisit.mode} known={known} taken={new Set(sheetVisit.guests.map(guest => guestKey(sheetVisit.mode, guest.phone, guest.name)))} onClose={() => setSheet({ kind: "daftar", id: sheetVisit.id })}
      onSave={guest => {
        const added = { name: guest.name.trim(), phone: guest.phone.trim(), contact: guest.contact?.trim() || undefined, people: parsePeople(guest.people) };
        commit(sheetVisit.id, visit => logged({ ...visit, guests: [...visit.guests, { id: `g${visit.guests.length + 1}-${Date.now().toString(36)}`, name: added.name, phone: added.phone, state: "belum", people: added.people, ...(visit.mode === "perusahaan" ? { contact: added.contact } : {}) }] }, `${added.name} ditambahkan sebagai tamu`), { kind: "guest-add", guest: added });
        setSheet({ kind: "daftar", id: sheetVisit.id }); say("Tamu ditambahkan.");
      }} />}

    {pickGuest && pickVisit && pickedGuest && <Pick title={pickedGuest.name} onCancel={() => setPickGuest(null)}
      options={[
        ...(!sync && pickVisit.minisite === "lengkap" ? [{ value: "dibuka" as const, label: "Tandai sudah dibuka", sub: "Simulasi prototipe: tamu membuka halamannya" }] : []),
        { value: "hadir", label: "Tandai hadir", sub: sync ? "Tamu sudah tiba di lobi" : "Simulasi prototipe: tamu check-in di lobi" },
        { value: "hapus", label: `Hapus ${MODE_NOUN[pickVisit.mode].toLowerCase()}` },
      ]}
      onPick={value => {
        const { visitId, guestId } = pickGuest; setPickGuest(null);
        if (value === "hapus") setAsk({ title: `Hapus ${pickedGuest.name}?`, message: "Tamu ini tidak lagi terdaftar di kunjungan.", action: "Hapus", run: () => commit(visitId, visit => logged({ ...visit, guests: visit.guests.filter(guest => guest.id !== guestId) }, `${pickedGuest.name} dihapus dari tamu`), { kind: "guest-remove", guestId }) });
        else if (value === "hadir") commit(visitId, visit => logged({ ...visit, guests: visit.guests.map(guest => guest.id === guestId ? { ...guest, state: "hadir" } : guest) }, `${pickedGuest.name} tiba`), { kind: "guest-arrived", guestId });
        else patch(visitId, visit => logged({ ...visit, guests: visit.guests.map(guest => guest.id === guestId ? { ...guest, state: value } : guest) }, `${pickedGuest.name} membuka halaman`));
      }} />}
    {ask && <Ask title={ask.title} message={ask.message} action={ask.action} danger onCancel={() => setAsk(null)} onAction={() => { ask.run(); setAsk(null); }} />}
    <Notices spoken={toast && !toast.problem ? toast.text : ""} toast={toast} onClose={() => setToast(null)} />
  </div>;
}

function VisitDetail({ visit, me, today, onBack, onSent, onSheet, onAsk, onSay, onCancel, canPhotos, photos, meals }: {
  visit: Visit; me: string; today: string; onBack(): void; onSent(visitId: string, guestId: string): void;
  onSheet(kind: SheetKind, section?: SectionId): void; onAsk(ask: AskState): void; onSay(text: string, problem?: boolean): void; onCancel(): void;
  /** Its owner or HR/GA: the photo link and the photos (10 Dec 2026). */ canPhotos: boolean; photos?: PhotosApi;
  /** The meal options, for the meal's name (10 Dec 2026). */ meals: readonly MealOption[];
}) {
  const mineVisit = visit.owner === me, done = isDone(visit, today);
  // The extras can be long sentences: their value goes under the title, not beside it.
  const sheetRow = (kind: "acara" | "tambahan", { value, ...props }: { icon: ReactNode; title: string; value?: ReactNode }) => {
    const parts = { ...props, sub: value };
    return mineVisit ? <RowButton {...parts} onClick={() => onSheet(kind)} /> : <RowInfo {...parts} />;
  };
  return <Detail title="Kunjungan" onBack={onBack}>
    <div className={css.stack}>
      <header className={css.summary}>
        <h2 className={css.summaryTitle}>{visit.title}</h2>
        <p className={css.summaryLine}>{sayDay(visit.date)} · {sayTimes(visit.time, visit.endTime)} · {visit.place}</p>
      </header>

      {!mineVisit && <p className={css.small}>Dibuat oleh {visit.owner}. Hanya pembuatnya yang bisa mengubah dan mengirim undangan.</p>}

      <InviteCard visit={visit} today={today} canSend={mineVisit && !done} onSent={onSent} onGuests={() => onSheet("daftar")} onPage={() => onSheet("undangan")} />

      <Group label="Acara" icons>
        {sheetRow("acara", { icon: <CalendarDays size={20} />, title: "Waktu", value: `${sayDay(visit.date)}, ${sayTimes(visit.time, visit.endTime)}` })}
        {sheetRow("acara", { icon: <MapPin size={20} />, title: "Tempat", value: visit.place })}
        {sheetRow("acara", { icon: <UserRound size={20} />, title: "Penanggung jawab", value: visit.pic })}
      </Group>
      <Group label="Layar TV di lobi" note="Sambutan saat tamu datang, terima kasih setelah selesai. Diisi otomatis dari kunjungan.">
        <div className={css.tvCard}><TvPair visit={visit} /></div>
        {mineVisit ? <RowButton icon={<Tv size={20} />} title="Ubah layar TV" onClick={() => onSheet("tv")} /> : <RowInfo icon={<Tv size={20} />} title="Layar TV" value="Dibuat otomatis" />}
      </Group>

      <Group label="Pendamping, tujuan, dan konsumsi" icons>
        {visit.mode === "orang" && sheetRow("tambahan", { icon: <Building2 size={20} />, title: "Perusahaan tamu", value: visit.company || "Belum diisi" })}
        {sheetRow("tambahan", { icon: <Users size={20} />, title: "Pendamping tamu", value: visit.companions || "Belum diisi" })}
        {sheetRow("tambahan", { icon: <HandHeart size={20} />, title: "Tujuan kunjungan", value: visit.purpose || "Belum diisi" })}
        {sheetRow("tambahan", { icon: <Sparkles size={20} />, title: "Pertama kali ke Werkudara", value: visit.firstVisit === "ya" ? "Ya" : visit.firstVisit === "tidak" ? "Pernah datang" : "Belum diisi" })}
        {sheetRow("tambahan", { icon: <Utensils size={20} />, title: "Konsumsi", value: mealLine(visit, meals) || "Belum diisi" })}
      </Group>

      <Group label="Detail untuk tim GA" icons note={mineVisit ? "Untuk tamu penting: latar, selera, dan ruang. Yang kosong ditulis “-” di pesan untuk GA." : undefined}>
        {SECTIONS.map(section => {
          const parts = { icon: SECTION_ICON[section.id], title: section.title, sub: sectionSummary(visit.details, section) };
          return mineVisit ? <RowButton key={section.id} {...parts} onClick={() => onSheet("detail", section.id)} /> : <RowInfo key={section.id} {...parts} />;
        })}
      </Group>

      {mineVisit && !done && <Group label="Tim GA" note="Pesannya berformat sama dengan form request hosting. Kamu memilih grup GA di WhatsApp.">
        <RowButton icon={<Send size={20} />} title="Kirim info hosting ke GA" value={visit.gaSent ? "Sudah dibuka di WhatsApp" : "Belum"} onClick={() => onSheet("ga")} />
      </Group>}

      {canPhotos && <VisitPhotos visit={visit} api={photos} onSay={onSay} />}

      <Group label="Setelah kunjungan" icons note={done ? undefined : "Terbuka setelah hari kunjungan."}>
        {(["Terima kasih dan survei", "Bagikan galeri ke tamu"] as const).map((title, index) => {
          const icon = [<HandHeart key="h" size={20} />, <Share2 key="s" size={20} />][index];
          return done && mineVisit ? <RowButton key={title} icon={icon} title={title} onClick={() => onSay("Prototipe: bagian ini dibuat setelah tampilan disetujui.")} />
            : <RowInfo key={title} icon={icon} title={title} value={done ? undefined : "Belum"} />;
        })}
      </Group>

      {mineVisit && !done && <Group><RowButton danger chevron={false} icon={<Trash2 size={20} />} title="Batalkan kunjungan"
        onClick={() => onAsk({ title: "Batalkan kunjungan ini?", message: "Tamu yang sudah dikirimi undangan tidak diberi tahu otomatis.", action: "Batalkan kunjungan", run: onCancel })} /></Group>}
    </div>
  </Detail>;
}
