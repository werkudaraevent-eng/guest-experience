"use client";

import { useCallback, useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from "lucide-react";
import { Card, ConsoleButton, ConsoleButtonLink, PageHeader, Pill } from "@/components/console";
import { Flash, type FlashMessage } from "@/components/hr-admin/Flash";
import type { HostingOptions } from "@/lib/hosting/fields";
import { isGaGroup } from "@/lib/hosting/visit";
import { MEAL_LIMITS, NO_MEAL, type MealOption } from "@/lib/hosting/meals";
import { roomLine } from "@/lib/hosting/rooms";
import type { Room } from "@/lib/pra-wam/appraisal";
import { wamAdminPath } from "@/lib/routes";
import { useMealsDraft } from "@/components/hosting/useMealsDraft";
import { errorMessage } from "@/components/admin/shared/api";
import css from "./hosting-admin.module.css";

/** Who has the Admin menu in the prototype (made-up names). In Journey it is whoever's job is HR or General Affair. */
const MANAGERS = [{ name: "Rani Contoh", job: "HR" }, { name: "Joko Contoh", job: "General Affair" }];

/** A short list GA/HR keeps (relation, rooms): remove with the bin, add a line, then save. */
function ListCard({ title, lead, items, onSave }: { title: string; lead: string; items: string[]; onSave(items: string[]): void }) {
  const [list, setList] = useState(items);
  const [draft, setDraft] = useState("");
  const name = draft.trim();
  const duplicate = list.some(item => item.toLowerCase() === name.toLowerCase());
  const changed = list.length !== items.length || list.some((item, index) => item !== items[index]);
  const add = () => { if (name && !duplicate) { setList(current => [...current, name]); setDraft(""); } };
  const id = title.toLowerCase().replace(/\W+/g, "-");
  return <Card title={title}>
    <p className={css.small}>{lead}</p>
    {list.length === 0 ? <p className={css.muted}>Belum ada pilihan. Karyawan tetap bisa menulis sendiri.</p>
      : <ul className={css.editList} aria-label={title}>{list.map(item => <li key={item}><span>{item}</span>
        <button type="button" className={css.removeButton} aria-label={`Hapus ${item}`} onClick={() => setList(current => current.filter(other => other !== item))}><Trash2 size={16} aria-hidden /></button></li>)}</ul>}
    <div className={css.addLine}>
      <label className={css.field}>Pilihan baru
        <input type="text" value={draft} maxLength={40} aria-describedby={duplicate ? `${id}-ada` : undefined}
          onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); add(); } }} /></label>
      <ConsoleButton icon={<Plus size={16} aria-hidden />} disabled={!name || duplicate} onClick={add}>Tambah</ConsoleButton>
      <ConsoleButton variant="primary" disabled={!changed} onClick={() => onSave(list)}>Simpan</ConsoleButton>
    </div>
    {duplicate && <p id={`${id}-ada`} className={css.warn} role="status">Sudah ada di daftar.</p>}
  </Card>;
}

/**
 * Which rooms of the office floor plan guests may be given (10 Dec 2026): ticked here, shown on the
 * plan with their bookings when a visit's room is picked. The rooms themselves are edited only in
 * Admin WAM → Ruang dan denah, so every app shows the same plan.
 */
function RoomsCard({ rooms, ticked, onSave }: { rooms: Room[]; ticked: string[]; onSave(ids: string[]): void }) {
  const [chosen, setChosen] = useState(ticked);
  const known = rooms.filter(room => chosen.includes(room.id)).map(room => room.id);
  const changed = known.length !== ticked.filter(id => rooms.some(room => room.id === id)).length || known.some(id => !ticked.includes(id));
  const flip = (id: string) => setChosen(current => current.includes(id) ? current.filter(other => other !== id) : [...current, id]);
  return <Card title="Ruang dari denah">
    <p className={css.small}>Centang ruang yang boleh dipakai untuk tamu. Saat karyawan mengisi ruang kunjungan, ruang ini tampil di denah kantor beserta booking-nya pada jam itu (dari WAM Book dan Booking Kantor). Ruang yang sudah dibooking tetap bisa dipilih dengan peringatan.</p>
    {rooms.length === 0 ? <p className={css.muted}>Ruang di denah belum bisa dibaca. Karyawan tetap memilih dari Tempat di luar denah.</p>
      : <ul className={css.tickList} aria-label="Ruang di denah kantor">{rooms.map(room => <li key={room.id}>
        <label className={css.tickRow}><input type="checkbox" checked={chosen.includes(room.id)} onChange={() => flip(room.id)} />
          <span className={css.tickText}><strong>{room.name}</strong><span>{roomLine(room)}</span></span></label>
      </li>)}</ul>}
    <div className={css.addLine}>
      <ConsoleButtonLink href={wamAdminPath.rooms} icon={<ExternalLink size={16} aria-hidden />}>Ubah ruang dan denah di Admin WAM</ConsoleButtonLink>
      <ConsoleButton variant="primary" disabled={!changed || rooms.length === 0} onClick={() => onSave(known)}>Simpan</ConsoleButton>
    </div>
  </Card>;
}

/** The meal options (10 Dec 2026): name, the line shown under it, and the order; "Tanpa makanan" can be renamed, never removed. */
function MealsCard({ meals, onSave }: { meals: MealOption[]; onSave(meals: MealOption[]): void }) {
  const draft = useMealsDraft(meals);
  return <Card title="Makanan">
    <p className={css.small}>Pilihan makanan di Tambahan kunjungan, dengan keterangan singkat di bawah namanya. Kunjungan lama tetap memakai pilihan yang sudah dihapus.</p>
    <ol className={css.mealList} aria-label="Pilihan makanan">{draft.list.map((item, index) => {
      const label = item.name.trim() || `Pilihan ${index + 1}`;
      return <li key={item.id} className={css.mealItem}>
        <label className={css.field}>Nama
          <input type="text" value={item.name} maxLength={MEAL_LIMITS.name} placeholder="Mis. Makan siang" onChange={event => draft.change(item.id, { name: event.target.value })} /></label>
        <label className={`${css.field} ${css.fieldWide}`}>Keterangan
          <input type="text" value={item.description} maxLength={MEAL_LIMITS.description} placeholder="Mis. Makan siang bersama tamu." onChange={event => draft.change(item.id, { description: event.target.value })} /></label>
        <span className={css.mealTools}>
          <button type="button" className={css.iconButton} aria-label={`Naikkan ${label}`} disabled={index === 0} onClick={() => draft.move(index, -1)}><ArrowUp size={16} aria-hidden /></button>
          <button type="button" className={css.iconButton} aria-label={`Turunkan ${label}`} disabled={index === draft.list.length - 1} onClick={() => draft.move(index, 1)}><ArrowDown size={16} aria-hidden /></button>
          {item.key === NO_MEAL ? <span className={css.muted}>Selalu ada</span>
            : <button type="button" className={css.iconButton} aria-label={`Hapus ${label}`} onClick={() => draft.remove(item.id)}><Trash2 size={16} aria-hidden /></button>}
        </span>
      </li>;
    })}</ol>
    {draft.problem && <p className={css.warn} role="status">{draft.problem}</p>}
    <div className={css.addLine}>
      <ConsoleButton icon={<Plus size={16} aria-hidden />} disabled={draft.full} onClick={draft.add}>Tambah pilihan</ConsoleButton>
      <ConsoleButton variant="primary" disabled={!!draft.problem || !draft.changed} onClick={() => onSave(draft.result())}>Simpan</ConsoleButton>
    </div>
    {draft.full && <p className={css.muted}>Paling banyak {MEAL_LIMITS.count} pilihan.</p>}
  </Card>;
}

/**
 * Admin Hosting → Pengaturan (8 Dec 2026): the lists the app offers (relation, rooms), the GA
 * WhatsApp group, and who manages Hosting (read-only: it follows the job in Journey). The
 * prototype keeps the changes in memory only.
 */
export function HostingSettings({ initial, saveOptions, managers = MANAGERS, rooms = [] }: {
  initial: HostingOptions;
  /** The real Admin: keeps the options on the server and gives back what was kept. Without it the prototype keeps them in memory. */
  saveOptions?: (next: HostingOptions) => Promise<HostingOptions>;
  /** Who has the Admin menu: the real list in the real Admin, made-up names in the prototype. */
  managers?: { name: string; job: string }[];
  /** Every room of the office floor plan (pw_rooms), to tick the ones guests may use (10 Dec 2026). */
  rooms?: Room[];
}) {
  const [options, setOptions] = useState(initial);
  const [group, setGroup] = useState(initial.gaGroup);
  const [message, setMessage] = useState<FlashMessage>(null);
  const clear = useCallback(() => setMessage(null), []);
  const wrong = group.trim() !== "" && !isGaGroup(group);
  const save = async (next: Partial<HostingOptions>, text: string) => {
    if (!saveOptions) { setOptions(current => ({ ...current, ...next })); setMessage({ tone: "success", text: `${text} Prototipe: tersimpan di layar ini saja.` }); return; }
    try {
      const kept = await saveOptions({ ...options, ...next });
      setOptions(kept); setGroup(kept.gaGroup); setMessage({ tone: "success", text });
    } catch (problem) { setMessage({ tone: "error", text: errorMessage(problem) }); }
  };

  return <>
    <PageHeader title="Pengaturan" subtitle="Pilihan cepat yang muncul di aplikasi Hosting (hubungan, ruang, makanan), dan grup WhatsApp tim GA." />
    <Flash message={message} onClose={clear} />
    <div className={css.stack}>
      <ListCard title="Hubungan dengan Werkudara" lead="Pilihan cepat untuk jenis hubungan tamu, mis. Klien atau Partner. Karyawan tetap boleh menulis sendiri." items={options.relations} onSave={relations => void save({ relations }, "Pilihan hubungan disimpan.")} />
      <RoomsCard rooms={rooms} ticked={options.venueRooms} onSave={venueRooms => void save({ venueRooms }, "Ruang dari denah disimpan.")} />
      <ListCard key={`tempat-${options.venues.join("|")}`} title="Tempat di luar denah" lead="Tempat yang tidak ada di denah kantor, mis. restoran langganan. Muncul sebagai pilihan cepat di samping ruang dari denah; kalau belum ada ruang yang dicentang, hanya daftar ini yang muncul." items={options.venues} onSave={venues => void save({ venues }, "Daftar tempat disimpan.")} />
      <MealsCard key={options.meals.map(meal => `${meal.key}:${meal.name}:${meal.description}`).join("|")} meals={options.meals} onSave={meals => void save({ meals }, "Pilihan makanan disimpan.")} />
      <Card title="Grup WhatsApp GA">
        <p className={css.small}>Tombol kirim info hosting di aplikasi membuka grup ini. Tempel link undangannya dari WhatsApp (Info grup, lalu Undang lewat link). Boleh dikosongkan: pengirim lalu memilih grup sendiri.</p>
        <div className={css.addLine}>
          <label className={css.field}>Link grup
            <input type="url" inputMode="url" value={group} placeholder="https://chat.whatsapp.com/..." aria-invalid={wrong} aria-describedby={wrong ? "link-ga-salah" : undefined} onChange={event => setGroup(event.target.value)} /></label>
          <ConsoleButton variant="primary" disabled={wrong || group.trim() === options.gaGroup} onClick={() => void save({ gaGroup: group.trim() }, "Grup GA disimpan.")}>Simpan</ConsoleButton>
        </div>
        {wrong && <p id="link-ga-salah" className={css.warn} role="status">Link grup WhatsApp diawali https://chat.whatsapp.com/</p>}
        <p className={css.small}>WhatsApp tidak bisa mengisi pesan otomatis ke grup lewat link undangan, jadi pesan disalin dulu lalu ditempel di grup.</p>
      </Card>
      <Card title="Siapa yang mengelola">
        <p className={css.small}>Tidak ditambah satu per satu. Menu Admin Hosting muncul sendiri untuk karyawan yang jabatannya HR atau General Affair di daftar karyawan Journey, dan hilang saat jabatannya berubah. Orang lain bisa diberi izin Admin Hosting di Super admin, Akses admin.</p>
        <ul className={css.managers} aria-label="Pengelola Hosting">{managers.length === 0 ? <li><span className={css.muted}>Belum ada. Isi jabatan HR atau General Affair di Data karyawan, atau beri izin di Akses admin.</span></li> : managers.map(person => <li key={person.name}><span>{person.name}</span><Pill tone="blue">{person.job}</Pill></li>)}</ul>
      </Card>
    </div>
  </>;
}
