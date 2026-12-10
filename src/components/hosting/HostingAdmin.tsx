"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, BellRing, CalendarDays, CircleCheck, DoorOpen, Handshake, MapPin, MessageCircle, Plus, RefreshCw, Trash2, UserRound, Utensils } from "lucide-react";
import { Empty, Group, Pick, RowButton, RowInfo, Segmented, Sheet } from "@/components/hr/ui";
import app from "@/components/hr/app.module.css";
import fields from "@/components/hr/absen.module.css";
import { BEO_HINT, BEO_WORD, beoFileName, beoText } from "@/lib/hosting/beo";
import { saveBlob, saveTextFile } from "@/lib/hosting/download";
import type { HostingOptions } from "@/lib/hosting/fields";
import type { MealOption } from "@/lib/hosting/meals";
import { guestCounts, isDone, isGaGroup, sayDay, sayTime, type Visit } from "@/lib/hosting/visit";
import { hostingApi, wamAdminPath } from "@/lib/routes";
import { MEAL_LIMITS, NO_MEAL } from "@/lib/hosting/meals";
import { roomLine } from "@/lib/hosting/rooms";
import type { Room } from "@/lib/pra-wam/appraisal";
import { errorText } from "@/components/pra-wam/api";
import { useMealsDraft } from "./useMealsDraft";
import type { RoomsLoader } from "./VenuePicker";
import css from "./hosting.module.css";
import { Bar } from "./VisitSheets";

/*
 * The Admin part of Hosting (8 Dec 2026), for the GA and HR team: every visit with its BEO to
 * download, and the lists and the number the app uses. The prototype keeps the settings in
 * memory; the real app keeps them with the rest of Journey's settings.
 */

type View = "kunjungan" | "pengaturan";
type Edit = "relations" | "venues" | "rooms" | "meals" | "ga" | null;
/** Who runs the app (made-up names; the real list comes from Journey Admin). */
const MANAGERS = ["Rani Contoh · HR", "Joko Contoh · GA"];

const byDate = (a: Visit, b: Visit) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);


export function HostingAdmin({ visits, today, options, onOptions, onOpen, onSay, loadRooms, real = false }: {
  visits: Visit[]; today: string; options: HostingOptions; onOptions(next: HostingOptions): void; onOpen(id: string): void; onSay(text: string, problem?: boolean): void;
  /** The office floor plan's rooms, to tick the ones guests may use (10 Dec 2026). */
  loadRooms: RoomsLoader;
  /** The real app: the BEO is the PDF the server makes. The prototype saves a sample text. */
  real?: boolean;
}) {
  const [view, setView] = useState<View>("kunjungan");
  const [filter, setFilter] = useState<"akan" | "selesai">("akan");
  const [pickId, setPickId] = useState<string | null>(null);
  const [edit, setEdit] = useState<Edit>(null);

  const upcoming = visits.filter(visit => !isDone(visit, today)).sort(byDate);
  const finished = visits.filter(visit => isDone(visit, today)).sort((a, b) => byDate(b, a));
  const shown = filter === "akan" ? upcoming : finished;
  const picked = pickId ? visits.find(visit => visit.id === pickId) ?? null : null;

  const download = async (visit: Visit) => {
    if (real) {
      const name = beoFileName(visit, "pdf");
      try {
        const response = await fetch(hostingApi.beo(visit.id), { credentials: "same-origin", cache: "no-store" });
        if (!response.ok) {
          const failure = await response.json().catch(() => null) as { message?: string } | null;
          onSay(failure?.message || "BEO belum bisa dibuat. Coba lagi sebentar.", true); return;
        }
        saveBlob(name, await response.blob());
        onSay(`${BEO_WORD} diunduh (${name}).`);
      } catch { onSay("Tidak dapat terhubung. Periksa jaringan lalu coba lagi.", true); }
      return;
    }
    const name = beoFileName(visit);
    saveTextFile(name, beoText(visit, options.meals));
    onSay(`${BEO_WORD} diunduh (${name}). Prototipe: berupa teks contoh; aslinya PDF dari Journey.`);
  };

  return <div className={app.screen}>
    <p className={css.small}>Untuk tim GA dan HR: semua kunjungan, unduh BEO, dan pengaturan aplikasi.</p>
    <Segmented<View> label="Bagian admin" value={view} onChange={setView}
      options={[{ value: "kunjungan", label: "Kunjungan" }, { value: "pengaturan", label: "Pengaturan" }]} />

    {view === "kunjungan" && <>
      <Segmented<"akan" | "selesai"> label="Kunjungan semua orang" value={filter} onChange={setFilter}
        options={[{ value: "akan", label: "Akan datang", count: upcoming.length, unit: "kunjungan" }, { value: "selesai", label: "Selesai", count: finished.length, unit: "kunjungan" }]} />
      {shown.length === 0
        ? <Empty icon={<CalendarDays size={32} aria-hidden />} title="Belum ada kunjungan">Kunjungan yang dibuat karyawan tampil di sini.</Empty>
        : <Group icons note="Ketuk kunjungan untuk mengunduh BEO atau membukanya.">{shown.map(visit => {
          const told = visit.gaSent;
          return <RowButton key={visit.id} icon={<CalendarDays size={20} />} title={visit.title} onClick={() => setPickId(visit.id)}
            sub={<span className={css.subStack}>
              <span>{sayDay(visit.date)} · {sayTime(visit.time)} · {visit.owner} · {guestCounts(visit).total} tamu</span>
              {!isDone(visit, today) && <span className={told ? css.gaTold : css.gaWaiting}>{told ? <CircleCheck size={14} aria-hidden /> : <BellRing size={14} aria-hidden />}{told ? "GA sudah diberi tahu" : "GA belum diberi tahu"}</span>}
            </span>} />;
        })}</Group>}
    </>}

    {view === "pengaturan" && <>
      <Group label="Daftar pilihan" icons note="Muncul sebagai pilihan cepat saat karyawan mengisi detail kunjungan.">
        <RowButton icon={<Handshake size={20} />} title="Hubungan dengan Werkudara" value={`${options.relations.length} pilihan`} onClick={() => setEdit("relations")} />
        <RowButton icon={<DoorOpen size={20} />} title="Ruang dari denah" value={`${options.venueRooms.length} ruang`} onClick={() => setEdit("rooms")} />
        <RowButton icon={<MapPin size={20} />} title="Tempat di luar denah" value={`${options.venues.length} pilihan`} onClick={() => setEdit("venues")} />
        <RowButton icon={<Utensils size={20} />} title="Makanan" value={`${options.meals.length} pilihan`} onClick={() => setEdit("meals")} />
      </Group>
      <Group label="Tim GA" icons note="Tombol kirim info hosting membuka grup WhatsApp ini. Kalau kosong, pengirim memilih grupnya sendiri di WhatsApp.">
        <RowButton icon={<MessageCircle size={20} />} title="Grup WhatsApp GA" value={options.gaGroup ? "Sudah diisi" : "Belum diisi"} onClick={() => setEdit("ga")} />
      </Group>
      <Group label="Pengelola" icons note="Yang bisa membuka bagian Admin ini. Akses diatur di Journey Admin.">
        {MANAGERS.map(name => <RowInfo key={name} icon={<UserRound size={20} />} title={name} />)}
      </Group>
    </>}

    {picked && <Pick<"beo" | "buka"> title={picked.title} onCancel={() => setPickId(null)}
      options={[
        { value: "beo", label: `Unduh ${BEO_WORD}`, sub: BEO_HINT },
        { value: "buka", label: "Lihat kunjungan" },
      ]}
      onPick={value => { setPickId(null); if (value === "buka") onOpen(picked.id); else download(picked); }} />}

    {edit === "relations" && <ListSheet title="Hubungan dengan Werkudara" lead="Pilihan cepat untuk jenis hubungan, mis. Klien atau Partner." items={options.relations} onClose={() => setEdit(null)}
      onSave={relations => { onOptions({ ...options, relations }); setEdit(null); onSay("Daftar hubungan disimpan."); }} />}
    {edit === "venues" && <ListSheet title="Tempat di luar denah" lead="Tempat yang tidak ada di denah kantor, mis. restoran langganan. Muncul di samping ruang dari denah." items={options.venues} onClose={() => setEdit(null)}
      onSave={venues => { onOptions({ ...options, venues }); setEdit(null); onSay("Daftar tempat disimpan."); }} />}
    {edit === "rooms" && <RoomsSheet ticked={options.venueRooms} load={loadRooms} onClose={() => setEdit(null)}
      onSave={venueRooms => { onOptions({ ...options, venueRooms }); setEdit(null); onSay("Ruang dari denah disimpan."); }} />}
    {edit === "meals" && <MealsSheet meals={options.meals} onClose={() => setEdit(null)}
      onSave={meals => { onOptions({ ...options, meals }); setEdit(null); onSay("Pilihan makanan disimpan."); }} />}
    {edit === "ga" && <GaGroupSheet value={options.gaGroup} onClose={() => setEdit(null)}
      onSave={gaGroup => { onOptions({ ...options, gaGroup }); setEdit(null); onSay(gaGroup ? "Grup GA disimpan." : "Grup GA dikosongkan."); }} />}
  </div>;
}

/** A short list GA/HR keeps: add one, remove one, then save. */
function ListSheet({ title, lead, items, onSave, onClose }: { title: string; lead: string; items: string[]; onSave(items: string[]): void; onClose(): void }) {
  const [list, setList] = useState(items);
  const [draft, setDraft] = useState("");
  const name = draft.trim();
  const duplicate = list.some(item => item.toLowerCase() === name.toLowerCase());
  const add = () => { if (name && !duplicate) { setList(current => [...current, name]); setDraft(""); } };
  return <Sheet title={title} lead={{ kind: "cancel", onClick: onClose }} action={<Bar onClick={() => onSave(list)}>Simpan</Bar>}>
    <p className={css.small}>{lead}</p>
    {list.length === 0 ? <p className={css.small}>Belum ada pilihan. Karyawan tetap bisa menulis sendiri.</p>
      : <ul className={css.editList}>{list.map(item => <li key={item}><span>{item}</span>
        <button type="button" className={css.removeButton} aria-label={`Hapus ${item}`} onClick={() => setList(current => current.filter(other => other !== item))}><Trash2 size={20} aria-hidden /></button></li>)}</ul>}
    <div className={css.addLine}>
      <label className={fields.field}><span>Pilihan baru</span>
        <input type="text" value={draft} maxLength={40} aria-describedby={duplicate ? "pilihan-ada" : undefined}
          onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); add(); } }} /></label>
      <button type="button" className={css.addButton} disabled={!name || duplicate} onClick={add}><Plus size={20} aria-hidden />Tambah</button>
    </div>
    {duplicate && <p id="pilihan-ada" className={css.warn} role="status">Sudah ada di daftar.</p>}
  </Sheet>;
}

function GaGroupSheet({ value, onSave, onClose }: { value: string; onSave(link: string): void; onClose(): void }) {
  const [link, setLink] = useState(value);
  const wrong = link.trim() !== "" && !isGaGroup(link);
  return <Sheet title="Grup WhatsApp GA" lead={{ kind: "cancel", onClick: onClose }} action={<Bar disabled={wrong} onClick={() => onSave(link.trim())}>Simpan</Bar>}>
    <p className={css.small}>Tempel link undangan grup GA dari WhatsApp (Info grup, lalu Undang lewat link). Boleh dikosongkan: pengirim lalu memilih grup sendiri.</p>
    <label className={fields.field}><span>Link grup</span>
      <input type="url" inputMode="url" value={link} aria-invalid={wrong} aria-describedby={wrong ? "link-ga-salah" : undefined} placeholder="https://chat.whatsapp.com/..." onChange={event => setLink(event.target.value)} /></label>
    {wrong && <p id="link-ga-salah" className={css.warn} role="status">Link grup WhatsApp diawali https://chat.whatsapp.com/</p>}
  </Sheet>;
}

/**
 * Which rooms of the office floor plan guests may be given (10 Dec 2026). The rooms themselves (name,
 * capacity, spot) are edited only in Admin WAM → Ruang dan denah, so every app shows the same plan.
 */
function RoomsSheet({ ticked, load, onSave, onClose }: { ticked: string[]; load: RoomsLoader; onSave(ids: string[]): void; onClose(): void }) {
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [problem, setProblem] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [chosen, setChosen] = useState(ticked);
  useEffect(() => {
    let alive = true;
    load().then(
      answer => { if (!alive) return; setRooms(answer.rooms); setProblem(answer.ready ? "" : "Denah ruang belum tersedia di database WAM."); },
      failure => { if (alive) setProblem(errorText(failure)); },
    );
    return () => { alive = false; };
  }, [load, attempt]);
  const flip = (id: string) => setChosen(current => current.includes(id) ? current.filter(other => other !== id) : [...current, id]);
  // Ids of rooms that are gone are dropped on save; the order is the plan's.
  const save = () => onSave((rooms ?? []).filter(room => chosen.includes(room.id)).map(room => room.id));
  return <Sheet title="Ruang dari denah" lead={{ kind: "cancel", onClick: onClose }} action={<Bar disabled={!rooms} onClick={save}>Simpan</Bar>}>
    <p className={css.small}>Centang ruang yang boleh dipakai untuk tamu. Saat mengisi kunjungan, ruang ini tampil di denah lengkap dengan jadwal booking-nya. Kalau tidak ada yang dicentang, karyawan memilih dari Tempat di luar denah.</p>
    {problem && <><p className={css.warn} role="status">{problem}</p>
      <button type="button" className={css.photoButton} onClick={() => { setProblem(""); setRooms(null); setAttempt(count => count + 1); }}><RefreshCw size={18} aria-hidden />Coba lagi</button></>}
    {!rooms && !problem && <div className={css.venueSkeleton} aria-busy="true" aria-label="Memuat ruang"><span /><span /><span /></div>}
    {rooms && (rooms.length === 0 ? (!problem && <p className={css.small}>Belum ada ruang di denah.</p>)
      : <ul className={css.tickList} aria-label="Ruang di denah kantor">{rooms.map(room => <li key={room.id}>
        <label className={css.tickRow}><input type="checkbox" checked={chosen.includes(room.id)} onChange={() => flip(room.id)} />
          <span className={css.venueText}><strong>{room.name}</strong><span>{roomLine(room)}</span></span></label>
      </li>)}</ul>)}
    <p className={css.small}>Nama ruang, kapasitas, dan letaknya di denah diatur di <a className={css.linkLine} href={wamAdminPath.rooms} target="_blank" rel="noopener noreferrer">Admin WAM, Ruang dan denah</a>.</p>
  </Sheet>;
}

/** The meal options: name and the line under it, in the order shown; "Tanpa makanan" can be renamed, never removed (10 Dec 2026). */
function MealsSheet({ meals, onSave, onClose }: { meals: readonly MealOption[]; onSave(meals: MealOption[]): void; onClose(): void }) {
  const draft = useMealsDraft(meals);
  return <Sheet title="Makanan" lead={{ kind: "cancel", onClick: onClose }} action={<Bar disabled={!!draft.problem || !draft.changed} onClick={() => onSave(draft.result())}>Simpan</Bar>}>
    <p className={css.small}>Pilihan makanan yang muncul saat karyawan mengisi Tambahan kunjungan, dengan keterangan singkat di bawahnya. Urutannya sama dengan di sini.</p>
    <ol className={css.mealList} aria-label="Pilihan makanan">{draft.list.map((item, index) => {
      const label = item.name.trim() || `Pilihan ${index + 1}`;
      return <li key={item.id} className={css.mealItem}>
        <label className={fields.field}><span>Nama</span>
          <input type="text" value={item.name} maxLength={MEAL_LIMITS.name} placeholder="Mis. Makan siang" onChange={event => draft.change(item.id, { name: event.target.value })} /></label>
        <label className={fields.field}><span>Keterangan</span>
          <input type="text" value={item.description} maxLength={MEAL_LIMITS.description} placeholder="Mis. Makan siang bersama tamu." onChange={event => draft.change(item.id, { description: event.target.value })} /></label>
        <div className={css.mealTools}>
          <button type="button" className={css.toolButton} aria-label={`Naikkan ${label}`} disabled={index === 0} onClick={() => draft.move(index, -1)}><ArrowUp size={18} aria-hidden /></button>
          <button type="button" className={css.toolButton} aria-label={`Turunkan ${label}`} disabled={index === draft.list.length - 1} onClick={() => draft.move(index, 1)}><ArrowDown size={18} aria-hidden /></button>
          {item.key === NO_MEAL ? <span className={css.small}>Selalu ada</span>
            : <button type="button" className={css.removeButton} aria-label={`Hapus ${label}`} onClick={() => draft.remove(item.id)}><Trash2 size={20} aria-hidden /></button>}
        </div>
      </li>;
    })}</ol>
    {draft.problem && <p className={css.warn} role="status">{draft.problem}</p>}
    <button type="button" className={css.addButton} disabled={draft.full} onClick={draft.add}><Plus size={20} aria-hidden />Tambah pilihan</button>
    {draft.full && <p className={css.small}>Paling banyak {MEAL_LIMITS.count} pilihan.</p>}
  </Sheet>;
}
