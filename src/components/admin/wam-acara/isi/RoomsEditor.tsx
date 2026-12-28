"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeftRight, BedDouble, Check, EyeOff, KeyRound, MoveRight, Pencil, Plus, Send, Sparkles, Trash2, Undo2, UserMinus } from "lucide-react";
import { ConsoleButton, FilterChips, PageHeader, Pill, SearchField, type Crumb } from "@/components/console";
import { Notice } from "@/components/ui";
import { useConfirm } from "@/components/pra-wam/ConfirmDialog";
import { adminRequest, AdminApiError, errorMessage } from "@/components/admin/shared/api";
import { roomNumber } from "@/lib/main-wam/peserta/saya";
import { fold } from "@/lib/main-wam/admin/tsv";
import type { AdminRoomBoard } from "@/lib/server/main-wam/admin/rooms";
import type { StayBoard, StayCard, StayRoom } from "@/lib/server/pra-wam/stay";
import { mainWamAdminApi, praWamStayApi } from "@/lib/routes";
import { ContentTabs, described, Field, Waiting } from "./fields";
import { Sheet, SheetError } from "./Sheet";
import { applyMove, applySwap, freeBeds, moveTargets, roomGender, roomOf, swapTargets } from "./rooms-moves";
import css from "./isi.module.css";
import rc from "./rooms.module.css";

type Filter = "semua" | "kosong" | "cek" | "belum" | "tanpa-lantai";
type Open = { kind: "pindah" | "tukar"; person: StayCard } | { kind: "tambah" } | { kind: "ubah"; room: StayRoom } | null;
type Feedback = { tone: "success" | "error"; text: string; undo?: () => void } | null;

const day = (date: string) => new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
const when = (iso: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(iso));
const first = (name: string) => name.split(/\s+/)[0] ?? name;
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join("");

/**
 * Admin WAM 2026 → Kamar, the one place for rooms (owner, 24 Dec 2026: "taro di WAM saja"): the
 * hotel's rooms with who is in them, the people still waiting, Usulkan otomatis, Pindah and Tukar
 * per person from a searchable sheet, publishing to participants, adding and changing rooms, and
 * Main WAM's lantai and catatan per room. The pairing uses the stay answers, so it needs Data HR
 * open (hrUnlocked, open for every admin); every change goes to the Pra-WAM stay routes, which
 * check the rules again. The page moves a person at once and then reloads the server's view.
 */
export function RoomsEditor({ board, details, numbersShared, eventEnd, stay, infoHref, crumbs, title }: {
  board: StayBoard | null; details: AdminRoomBoard;
  /** The numbers are with the participants (shared at check-in); before, they see only who they share a room with. */
  numbersShared: boolean;
  eventEnd: string; stay: { hotel: string; checkIn: string; checkOut: string };
  infoHref: string; crumbs: readonly Crumb[]; title: string;
}) {
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [live, setLive] = useState(board);
  const [seen, setSeen] = useState(board);
  if (seen !== board) { setSeen(board); setLive(board); }
  const [notes, setNotes] = useState(() => new Map(details.rooms.map(room => [room.id, { floor: room.floor, note: room.note }])));
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("semua");
  const [open, setOpen] = useState<Open>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [moved, setMoved] = useState<string[]>([]);
  // Urungkan runs later, from an older render: it reads the board and the open sheet as they are then.
  const liveRef = useRef(live);
  const openRef = useRef(open);
  useEffect(() => { liveRef.current = live; openRef.current = open; });
  // After a pick the sheet closes and its opener may have moved rooms: the result line takes the focus.
  const feedbackRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (feedback && (!document.activeElement || document.activeElement === document.body)) feedbackRef.current?.focus();
  }, [feedback]);

  /** One change: the request, then the board right away (when it is a move) and the server's view. */
  async function act(what: string, request: () => Promise<{ message: string }>, done: { text?: string; local?: (current: StayBoard) => StayBoard; undo?: () => void; moved?: string[] } = {}) {
    const sheet = openRef.current;
    setBusy(what); setSheetError(null); setFieldErrors({});
    if (!sheet) setFeedback(null);
    try {
      const result = await request();
      if (done.local) setLive(current => (current ? done.local!(current) : current));
      setMoved(done.moved ?? []);
      setFeedback({ tone: "success", text: done.text ?? result.message, undo: done.undo });
      setOpen(null);
      router.refresh();
      return true;
    } catch (error) {
      const text = errorMessage(error);
      if (error instanceof AdminApiError && error.fieldErrors) setFieldErrors(error.fieldErrors);
      if (sheet) setSheetError(text); else setFeedback({ tone: "error", text });
      return false;
    } finally { setBusy(null); }
  }
  const send = (url: string, method: string, body?: unknown) => () => adminRequest(url, { method, body: body === undefined ? undefined : JSON.stringify(body) });

  const place = (person: StayCard, target: StayRoom | null, undoing = false): Promise<boolean> => {
    const now = liveRef.current;
    const from = now ? roomOf(now, person.id) : null;
    return act(`pindah-${person.id}`, send(praWamStayApi.place, "PUT", { employeeId: person.id, roomId: target?.id ?? null }), {
      text: target ? `${first(person.name)} sekarang di Kamar ${target.name}.` : `${first(person.name)} dikeluarkan dari Kamar ${from?.name ?? ""} dan kembali menunggu.`,
      local: current => applyMove(current, person.id, target?.id ?? null),
      moved: [person.id],
      undo: undoing ? undefined : () => void place(person, from, true),
    });
  };
  const swap = (person: StayCard, other: StayCard, undoing = false): Promise<boolean> => {
    const now = liveRef.current;
    const mine = now ? roomOf(now, person.id) : null;
    const theirs = now ? roomOf(now, other.id) : null;
    const where = (room: StayRoom | null) => (room ? `Kamar ${room.name}` : "daftar menunggu");
    return act(`tukar-${person.id}`, send(praWamStayApi.swap, "PUT", { employeeId: person.id, otherId: other.id }), {
      text: `Ditukar: ${first(person.name)} ke ${where(theirs)}, ${first(other.name)} ke ${where(mine)}.`,
      local: current => applySwap(current, person.id, other.id),
      moved: [person.id, other.id],
      undo: undoing ? undefined : () => void swap(person, other, true),
    });
  };

  if (!live) return <div className={css.page}>
    <PageHeader crumbs={crumbs} title={title} />
    <ContentTabs current="kamar" />
    <Notice tone="warning">Kamar belum bisa dibuka. Kuesioner belum ada, atau sesi admin berakhir: muat ulang halaman.</Notice>
  </div>;

  const rooms = live.rooms;
  const placed = rooms.reduce((sum, room) => sum + room.people.length, 0);
  const beds = rooms.reduce((sum, room) => sum + room.capacity, 0);
  const filled = rooms.filter(room => room.people.length).length;
  const floorOf = (room: StayRoom) => notes.get(room.id)?.floor ?? "";
  const purgeSoon = details.form?.stayDeleteOn && details.form.stayDeleteOn <= eventEnd;
  const words = fold(query).split(" ").filter(Boolean);
  const matches = (text: string) => words.every(word => fold(text).includes(word));
  const shownRooms = rooms.filter(room => {
    const keep = filter === "semua" || (filter === "kosong" ? freeBeds(room) > 0 : filter === "cek" ? room.blocked.length + room.notes.length > 0
      : filter === "belum" ? room.people.length > 0 && !room.reviewed : !floorOf(room).trim());
    return keep && matches(`${room.name} ${room.kind} ${floorOf(room)} ${room.people.map(person => person.name).join(" ")}`);
  });
  const shownWaiting = live.waiting.filter(person => matches(`${person.name} ${person.department}`));
  const chips = [
    { value: "semua" as const, label: "Semua", count: rooms.length },
    { value: "kosong" as const, label: "Ada kasur kosong", count: rooms.filter(room => freeBeds(room) > 0).length },
    { value: "cek" as const, label: "Perlu dicek", count: rooms.filter(room => room.blocked.length + room.notes.length > 0).length },
    { value: "belum" as const, label: "Belum ditinjau", count: rooms.filter(room => room.people.length && !room.reviewed).length },
    ...(details.migrated ? [{ value: "tanpa-lantai" as const, label: "Tanpa lantai", count: rooms.filter(room => !floorOf(room).trim()).length }] : []),
  ];

  const publish = live.publishedAt
    ? <ConsoleButton disabled={!!busy} icon={<Undo2 size={18} aria-hidden />} onClick={async () => {
      if (await confirm({ title: "Tarik kamar dari peserta?", body: "Peserta tidak lagi melihat kamar dan teman sekamarnya sampai diterbitkan lagi.", confirmLabel: "Tarik" })) void act("terbit", send(praWamStayApi.publish, "PUT", { published: false }));
    }}>Tarik dari peserta</ConsoleButton>
    : <ConsoleButton variant="primary" disabled={!!busy || !placed} icon={<Send size={18} aria-hidden />} onClick={async () => {
      if (await confirm({ title: "Terbitkan kamar ke peserta?", body: `Setiap peserta yang sudah dapat kamar melihat ${numbersShared ? "nomor kamar dan " : ""}teman sekamarnya di aplikasi WAM.${numbersShared ? "" : " Nomor kamar tetap tertutup sampai kamu membagikannya."} Perubahan sesudahnya langsung terlihat.${live.waiting.length ? ` ${live.waiting.length} orang masih menunggu kamar.` : ""}`, confirmLabel: "Terbitkan" })) void act("terbit", send(praWamStayApi.publish, "PUT", { published: true }));
    }}>Terbitkan ke peserta</ConsoleButton>;

  const firstNamed = rooms.find(room => room.people.length);
  const numbers = !live.publishedAt ? null : numbersShared
    ? <ConsoleButton disabled={!!busy} icon={<EyeOff size={18} aria-hidden />} onClick={async () => {
      if (await confirm({ title: "Sembunyikan nomor kamar?", body: "Peserta kembali melihat Menunggu pembagian. Teman sekamarnya tetap terlihat.", confirmLabel: "Sembunyikan" })) void act("nomor", send(mainWamAdminApi.roomNumbers, "PUT", { shared: false }));
    }}>Sembunyikan nomor kamar</ConsoleButton>
    : <ConsoleButton variant="primary" disabled={!!busy || !placed} icon={<KeyRound size={18} aria-hidden />} onClick={async () => {
      if (await confirm({ title: "Bagikan nomor kamar?", body: `Semua peserta langsung melihat nomor kamar, lantai, dan catatannya.${firstNamed ? ` Yang tampil adalah nama kamar di halaman ini, misalnya Kamar ${roomNumber(firstNamed.name)}.` : ""} Pastikan semuanya sudah nomor kamar hotel.`, confirmLabel: "Bagikan" })) void act("nomor", send(mainWamAdminApi.roomNumbers, "PUT", { shared: true }));
    }}>Bagikan nomor kamar</ConsoleButton>;

  const personRow = (person: StayCard, room: StayRoom | null) => <li key={person.id} className={`${rc.person} ${moved.includes(person.id) ? rc.personMoved : ""}`}>
    <span className={rc.avatar} aria-hidden>{initials(person.name)}</span>
    <div className={rc.who}>
      <strong>{person.name}</strong>
      <span>{[person.department, person.gender ?? "Belum mengisi bagian menginap"].filter(Boolean).join(" · ")}</span>
      {person.facts.length > 0 && <span className={rc.facts}>{person.facts.join(" · ")}</span>}
      {moved.includes(person.id) && <span className={rc.movedTag}><Check size={14} aria-hidden /> Baru dipindah</span>}
    </div>
    <div className={rc.personActions}>
      <ConsoleButton disabled={!!busy || !live.migrated} icon={<MoveRight size={18} aria-hidden />} aria-label={room ? `Pindahkan ${person.name}` : `Pilih kamar untuk ${person.name}`}
        variant={room ? "secondary" : "primary"} onClick={() => { setSheetError(null); setOpen({ kind: "pindah", person }); }}>{room ? "Pindah" : "Pilih kamar"}</ConsoleButton>
      {(room || rooms.some(item => item.people.length)) && <ConsoleButton disabled={!!busy || !live.migrated} icon={<ArrowLeftRight size={18} aria-hidden />} aria-label={`Tukar ${person.name} dengan orang lain`}
        onClick={() => { setSheetError(null); setOpen({ kind: "tukar", person }); }}>Tukar</ConsoleButton>}
      {room && <button type="button" className={css.iconButton} disabled={!!busy} aria-label={`Keluarkan ${person.name} dari Kamar ${room.name}`} title="Keluarkan dari kamar"
        onClick={() => void place(person, null)}><UserMinus size={18} aria-hidden /></button>}
    </div>
  </li>;

  return <div className={css.page}>
    {confirmDialog}
    <PageHeader crumbs={crumbs} title={title} subtitle="Bagi kamar, pindahkan orang, lalu terbitkan ke peserta."
      actions={live.migrated ? <>
        <ConsoleButton disabled={!!busy} icon={<Plus size={18} aria-hidden />} onClick={() => { setSheetError(null); setOpen({ kind: "tambah" }); }}>Tambah kamar</ConsoleButton>
        {publish}
        {numbers}
      </> : undefined} />
    <ContentTabs current="kamar" />
    {!live.migrated && <Notice tone="warning">Pembagian kamar menunggu pembaruan sistem. Hubungi tim CoE.</Notice>}
    {!details.migrated && <Waiting what="Lantai dan catatan kamar" />}
    {purgeSoon && <Notice tone="warning">Pembagian kamar dihapus otomatis pada {day(details.form!.stayDeleteOn!)} (Kuesioner → Pengaturan), sebelum acara selesai. Ubah tanggalnya ke sesudah {day(eventEnd)} supaya peserta tetap melihat kamarnya.</Notice>}
    {live.migrated && (live.publishedAt
      ? numbersShared
        ? <Notice tone="success">Terbit sejak {when(live.publishedAt)}. Peserta melihat nomor kamar dan teman sekamarnya, dan setiap perubahan di sini langsung terlihat.</Notice>
        : <Notice tone="info">Terbit sejak {when(live.publishedAt)}. Peserta melihat teman sekamarnya. Nomor kamar, lantai, dan catatan masih tertutup: ganti nama tiap kamar dengan nomor kamar hotel, lalu tekan Bagikan nomor kamar saat check-in.</Notice>
      : <Notice tone="info">Belum terbit. Peserta belum melihat kamar sampai kamu menekan Terbitkan ke peserta.</Notice>)}

    <div aria-live="polite" className={rc.feedback}>
      {feedback && <div ref={feedbackRef} tabIndex={-1} className={`${rc.feedbackRow} ${feedback.tone === "error" ? rc.feedbackError : ""}`} role={feedback.tone === "error" ? "alert" : "status"}>
        <span>{feedback.text}</span>
        {feedback.undo && <ConsoleButton disabled={!!busy} icon={<Undo2 size={16} aria-hidden />} onClick={feedback.undo}>Urungkan</ConsoleButton>}
      </div>}
    </div>

    {live.migrated && <>
      <ul className={css.summary} aria-label="Ringkasan kamar">
        <li><strong>{filled}</strong> dari {rooms.length} kamar terisi</li>
        <li><strong>{placed}</strong> dari {beds} kasur</li>
        <li><strong>{live.waiting.length}</strong> menunggu kamar</li>
        {live.unanswered > 0 && <li><strong>{live.unanswered}</strong> belum mengisi bagian menginap</li>}
      </ul>
      <p className={css.small}>{stay.hotel ? `${stay.hotel} · ` : ""}Check-in {stay.checkIn || "belum diisi"} · check-out {stay.checkOut || "belum diisi"}. <a href={infoHref}>Ubah di Info acara</a></p>

      {(rooms.length > 0 || live.waiting.length > 0) && <div className={rc.search}>
        <SearchField label="Cari kamar atau nama" placeholder="Cari nomor kamar atau nama" value={query} onChange={setQuery} />
      </div>}

      {live.waiting.length > 0 && <section className={rc.waiting} aria-labelledby="kamar-menunggu">
        <div className={rc.sectionHead}>
          <h2 id="kamar-menunggu"><AlertTriangle size={20} aria-hidden /> {live.waiting.length} orang belum dapat kamar</h2>
          <ConsoleButton disabled={!!busy || !rooms.length} icon={<Sparkles size={18} aria-hidden />} onClick={() => void act("usul", send(praWamStayApi.suggest, "POST"))}>Usulkan otomatis</ConsoleButton>
        </div>
        <p className={css.small}>Usulan otomatis mengisi kasur kosong dari isian menginap. Yang sudah dapat kamar tidak dipindah.</p>
        {shownWaiting.length ? <ul className={rc.people}>{shownWaiting.map(person => personRow(person, null))}</ul> : <p className={css.small}>Tidak ada yang cocok dengan pencarian.</p>}
      </section>}

      {rooms.length ? <section className={rc.roomsSection} aria-labelledby="kamar-daftar">
        <div className={rc.sectionHead}>
          <h2 id="kamar-daftar">Kamar</h2>
          <FilterChips<Filter> label="Saring kamar" value={filter} onChange={setFilter} chips={chips} />
        </div>
        <ul className={rc.rooms} aria-label="Daftar kamar">
          {shownRooms.map(room => <RoomCard key={room.id} room={room} busy={busy} detailsReady={details.migrated}
            detail={notes.get(room.id) ?? { floor: "", note: "" }} personRow={personRow}
            onReviewed={reviewed => void act(`tinjau-${room.id}`, send(praWamStayApi.room(room.id), "PATCH", { reviewed }), {
              text: reviewed ? `Kamar ${room.name} sudah ditinjau.` : `Tanda tinjau Kamar ${room.name} dilepas.`,
              local: current => ({ ...current, rooms: current.rooms.map(item => (item.id === room.id ? { ...item, reviewed } : item)) }),
            })}
            onEdit={() => { setSheetError(null); setOpen({ kind: "ubah", room }); }}
            onSaveDetail={(floor, note) => act(`detail-${room.id}`, async () => {
              const result = await adminRequest<{ id: string; floor: string; note: string }>(mainWamAdminApi.roomDetail(room.id), { method: "PUT", body: JSON.stringify({ floor, note }) });
              setNotes(current => new Map(current).set(room.id, { floor: result.data!.floor, note: result.data!.note }));
              return result;
            }, { text: `Lantai dan catatan Kamar ${room.name} tersimpan.` })} />)}
        </ul>
        {!shownRooms.length && <p className={css.small}>Tidak ada kamar yang cocok.</p>}
      </section> : <div className={css.empty}>
        <BedDouble size={24} aria-hidden />
        <h2>Belum ada kamar</h2>
        <p>Tambahkan kamar hotel dulu, satu per baris. Sesudah itu orang bisa ditempatkan, otomatis atau satu per satu.</p>
        <div className={css.emptyActions}><ConsoleButton variant="primary" icon={<Plus size={18} aria-hidden />} onClick={() => { setSheetError(null); setOpen({ kind: "tambah" }); }}>Tambah kamar</ConsoleButton></div>
      </div>}

      {placed > 0 && <div>
        <ConsoleButton disabled={!!busy} icon={<BedDouble size={18} aria-hidden />} onClick={async () => {
          if (await confirm({ title: "Kosongkan semua kamar?", body: `${placed} orang kembali ke daftar menunggu. Daftar kamar tetap ada.`, confirmLabel: "Kosongkan", danger: true })) void act("kosong", send(praWamStayApi.clear, "POST"));
        }}>Kosongkan semua penghuni</ConsoleButton>
      </div>}
    </>}

    <SheetError.Provider value={sheetError}>
      {open?.kind === "pindah" && <MoveSheet board={live} person={open.person} busy={!!busy} onClose={() => setOpen(null)} onPick={room => void place(open.person, room)} />}
      {open?.kind === "tukar" && <SwapSheet board={live} person={open.person} busy={!!busy} onClose={() => setOpen(null)} onPick={other => void swap(open.person, other)} />}
      {open?.kind === "tambah" && <AddRoomsSheet busy={busy === "tambah"} errors={fieldErrors.text ?? []} onClose={() => setOpen(null)}
        onSubmit={text => act("tambah", send(praWamStayApi.rooms, "POST", { text }))} />}
      {open?.kind === "ubah" && <EditRoomSheet room={open.room} busy={busy === `ubah-${open.room.id}`} errors={fieldErrors} onClose={() => setOpen(null)}
        onSubmit={change => act(`ubah-${open.room.id}`, send(praWamStayApi.room(open.room.id), "PATCH", change), { text: `Kamar ${change.name} tersimpan.` })}
        onDelete={async () => {
          const room = open.room;
          setOpen(null);
          if (await confirm({ title: `Hapus Kamar ${room.name}?`, body: room.people.length ? `${room.people.length} penghuninya kembali ke daftar menunggu.` : "Kamar ini kosong.", confirmLabel: "Hapus", danger: true }))
            void act(`hapus-${room.id}`, send(praWamStayApi.room(room.id), "DELETE"), { text: `Kamar ${room.name} dihapus.` });
        }} />}
    </SheetError.Provider>
  </div>;
}

/** One room: who is in it, what to look at, the reviewed mark, and Main WAM's lantai and catatan. */
function RoomCard({ room, busy, detailsReady, detail, personRow, onReviewed, onEdit, onSaveDetail }: {
  room: StayRoom; busy: string | null; detailsReady: boolean; detail: { floor: string; note: string };
  personRow: (person: StayCard, room: StayRoom) => ReactNode;
  onReviewed: (reviewed: boolean) => void; onEdit: () => void; onSaveDetail: (floor: string, note: string) => Promise<boolean>;
}) {
  const [floor, setFloor] = useState(detail.floor);
  const [note, setNote] = useState(detail.note);
  const [saved, setSaved] = useState(false);
  const changed = floor.trim() !== detail.floor || note.trim() !== detail.note;
  const left = freeBeds(room);
  const gender = roomGender(room);
  const status = !room.people.length ? `Kosong, ${room.capacity} kasur` : left ? `Sisa ${left} kasur` : "Penuh";
  const saving = busy === `detail-${room.id}`;
  return <li className={`${rc.room} ${room.blocked.length ? rc.roomBlocked : ""}`} aria-labelledby={`kamar-${room.id}`}>
    <div className={rc.roomHead}>
      <div>
        <h3 id={`kamar-${room.id}`}>Kamar {room.name}</h3>
        <p className={css.small}>{[room.kind, `${room.people.length} dari ${room.capacity} orang`, gender, detail.floor].filter(Boolean).join(" · ")}</p>
      </div>
      <Pill tone={!room.people.length ? "neutral" : left ? "warn" : "ok"} wrap>{status}</Pill>
    </div>
    {room.people.length ? <ul className={rc.people}>{room.people.map(person => personRow(person, room))}</ul> : <p className={css.small}>Belum ada penghuni.</p>}
    {room.blocked.map(text => <p key={text} className={rc.blocked}><AlertTriangle size={16} aria-hidden /> {text}</p>)}
    {room.notes.length > 0 && <ul className={rc.notes} aria-label={`Perlu dicek di Kamar ${room.name}`}>{room.notes.map(text => <li key={text}>{text}</li>)}</ul>}
    {detailsReady && <div className={rc.detail}>
      <label className={rc.detailField}><span>Lantai</span>
        <input className="input" value={floor} maxLength={40} placeholder="Belum diisi" onChange={event => { setFloor(event.target.value); setSaved(false); }} />
      </label>
      <label className={rc.detailField}><span>Catatan untuk peserta</span>
        <input className="input" value={note} maxLength={200} placeholder="Boleh kosong" onChange={event => { setNote(event.target.value); setSaved(false); }} />
      </label>
      <ConsoleButton variant={changed ? "primary" : "secondary"} disabled={!changed || !!busy} aria-label={`Simpan lantai dan catatan Kamar ${room.name}`}
        icon={saved && !changed ? <Check size={16} aria-hidden /> : undefined}
        onClick={() => void onSaveDetail(floor.trim(), note.trim()).then(ok => setSaved(ok))}>{saving ? "Menyimpan" : saved && !changed ? "Tersimpan" : "Simpan"}</ConsoleButton>
    </div>}
    <div className={rc.roomFoot}>
      <label className={rc.check}>
        <input type="checkbox" checked={room.reviewed} disabled={!!busy || !room.people.length} onChange={event => onReviewed(event.target.checked)} />
        Sudah ditinjau
      </label>
      <ConsoleButton disabled={!!busy} icon={<Pencil size={16} aria-hidden />} aria-label={`Ubah Kamar ${room.name}`} onClick={onEdit}>Ubah kamar</ConsoleButton>
    </div>
  </li>;
}

/** Pindah: every other room, searchable, the ones that fit first; one tap moves. */
function MoveSheet({ board, person, busy, onClose, onPick }: { board: StayBoard; person: StayCard; busy: boolean; onClose: () => void; onPick: (room: StayRoom | null) => void }) {
  const [query, setQuery] = useState("");
  const current = roomOf(board, person.id);
  const targets = useMemo(() => moveTargets(board, person, query), [board, person, query]);
  return <Sheet title={current ? `Pindahkan ${person.name}` : `Pilih kamar untuk ${person.name}`}
    subtitle={`${current ? `Sekarang di Kamar ${current.name}` : "Belum dapat kamar"}${person.gender ? ` · ${person.gender}` : ""}`}
    busy={busy} onClose={onClose}
    footer={<>
      {current && <ConsoleButton className={css.push} disabled={busy} icon={<UserMinus size={18} aria-hidden />} onClick={() => onPick(null)}>Keluarkan dari kamar</ConsoleButton>}
      <ConsoleButton disabled={busy} onClick={onClose}>Batal</ConsoleButton>
    </>}>
    <SearchField label="Cari kamar atau nama penghuni" placeholder="Cari nomor kamar atau nama penghuni" value={query} onChange={setQuery} />
    {targets.length ? <ul className={rc.pickList} aria-label="Kamar tujuan">
      {targets.map(({ room, ok, note }) => <li key={room.id}>
        <button type="button" className={rc.pick} disabled={!ok || busy} onClick={() => onPick(room)}>
          <span className={rc.pickMain}>
            <strong>Kamar {room.name}</strong>
            <span>{[room.kind, `${room.people.length} dari ${room.capacity} orang`].filter(Boolean).join(" · ")}</span>
            <span>{room.people.length ? room.people.map(item => item.name).join(", ") : "Belum ada penghuni"}</span>
          </span>
          <Pill tone={ok ? "ok" : "neutral"} wrap>{note}</Pill>
        </button>
      </li>)}
    </ul> : <p className={css.small}>Tidak ada kamar yang cocok.</p>}
  </Sheet>;
}

/** Tukar: everyone in another room (and, for someone with a room, those waiting); one tap swaps. */
function SwapSheet({ board, person, busy, onClose, onPick }: { board: StayBoard; person: StayCard; busy: boolean; onClose: () => void; onPick: (other: StayCard) => void }) {
  const [query, setQuery] = useState("");
  const current = roomOf(board, person.id);
  const targets = useMemo(() => swapTargets(board, person, query), [board, person, query]);
  return <Sheet title={`Tukar ${person.name}`}
    subtitle={current ? `Sekarang di Kamar ${current.name}. Pilih orang yang bertukar kasur dengannya.` : "Belum dapat kamar. Pilih orang yang kasurnya diambil alih, orang itu kembali menunggu."}
    busy={busy} onClose={onClose} footer={<ConsoleButton disabled={busy} onClick={onClose}>Batal</ConsoleButton>}>
    <SearchField label="Cari nama atau nomor kamar" placeholder="Cari nama atau nomor kamar" value={query} onChange={setQuery} />
    {targets.length ? <ul className={rc.pickList} aria-label="Tukar dengan">
      {targets.map(({ person: other, ok, note }) => <li key={other.id}>
        <button type="button" className={rc.pick} disabled={!ok || busy} onClick={() => onPick(other)}>
          <span className={rc.pickMain}>
            <strong>{other.name}</strong>
            <span>{[other.department, other.gender].filter(Boolean).join(" · ")}</span>
          </span>
          <Pill tone={ok ? "blue" : "neutral"} wrap>{note}</Pill>
        </button>
      </li>)}
    </ul> : <p className={css.small}>Tidak ada orang yang cocok.</p>}
  </Sheet>;
}

function AddRoomsSheet({ busy, errors, onClose, onSubmit }: { busy: boolean; errors: string[]; onClose: () => void; onSubmit: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const id = "kamar-tambah";
  return <Sheet title="Tambah kamar" subtitle="Satu kamar per baris: nomor, jenis, kapasitas." busy={busy} onClose={onClose} onSubmit={() => { if (text.trim()) void onSubmit(text); }}
    footer={<>
      <ConsoleButton disabled={busy} onClick={onClose}>Batal</ConsoleButton>
      <ConsoleButton type="submit" variant="primary" disabled={busy || !text.trim()} icon={<Plus size={18} aria-hidden />}>{busy ? "Menambahkan" : "Tambahkan"}</ConsoleButton>
    </>}>
    <Field id={id} label="Daftar kamar" error={errors[0]} hint={<>Rentang nomor boleh, misalnya 201-210, Twin bed, 2.</>}>
      <textarea className="textarea" rows={6} {...described(id, errors[0], true)} value={text} onChange={event => setText(event.target.value)} placeholder={"208, Twin bed, 2\n301-305, Triple, 3"} />
    </Field>
    {errors.length > 1 && <ul className={rc.errors}>{errors.slice(1).map(error => <li key={error}>{error}</li>)}</ul>}
  </Sheet>;
}

function EditRoomSheet({ room, busy, errors, onClose, onSubmit, onDelete }: {
  room: StayRoom; busy: boolean; errors: Record<string, string[]>; onClose: () => void;
  onSubmit: (change: { name: string; kind: string; capacity: number }) => Promise<boolean>; onDelete: () => void;
}) {
  const [name, setName] = useState(room.name);
  const [kind, setKind] = useState(room.kind);
  const [capacity, setCapacity] = useState(String(room.capacity));
  const id = `kamar-ubah-${room.id}`;
  return <Sheet title={`Ubah Kamar ${room.name}`} subtitle={`${room.people.length} dari ${room.capacity} orang`} busy={busy} onClose={onClose}
    onSubmit={() => { if (name.trim()) void onSubmit({ name: name.trim(), kind: kind.trim(), capacity: Number(capacity) }); }}
    footer={<>
      <ConsoleButton className={css.push} disabled={busy} icon={<Trash2 size={18} aria-hidden />} onClick={onDelete}>Hapus kamar</ConsoleButton>
      <ConsoleButton disabled={busy} onClick={onClose}>Batal</ConsoleButton>
      <ConsoleButton type="submit" variant="primary" disabled={busy || !name.trim()}>{busy ? "Menyimpan" : "Simpan"}</ConsoleButton>
    </>}>
    <Field id={`${id}-name`} label="Nomor atau nama" error={errors.name?.[0]}>
      <input className="input" {...described(`${id}-name`, errors.name?.[0])} value={name} maxLength={40} onChange={event => setName(event.target.value)} />
    </Field>
    <Field id={`${id}-kind`} label="Jenis" optional error={errors.kind?.[0]}>
      <input className="input" {...described(`${id}-kind`, errors.kind?.[0])} value={kind} maxLength={40} placeholder="Twin bed" onChange={event => setKind(event.target.value)} />
    </Field>
    <Field id={`${id}-capacity`} label="Kapasitas" error={errors.capacity?.[0]} hint="Tidak bisa lebih kecil dari jumlah penghuninya.">
      <input className="input" type="number" inputMode="numeric" min={1} max={8} {...described(`${id}-capacity`, errors.capacity?.[0], true)} value={capacity} onChange={event => setCapacity(event.target.value)} />
    </Field>
  </Sheet>;
}
