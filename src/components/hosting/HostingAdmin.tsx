"use client";

import { useState } from "react";
import { BellRing, CalendarDays, CircleCheck, DoorOpen, Handshake, MessageCircle, Plus, Trash2, UserRound } from "lucide-react";
import { Empty, Group, LargeHead, Pick, RowButton, RowInfo, Segmented, Sheet } from "@/components/hr/ui";
import app from "@/components/hr/app.module.css";
import fields from "@/components/hr/absen.module.css";
import { BEO_HINT, BEO_WORD, beoFileName, beoText, type BeoKind } from "@/lib/hosting/beo";
import type { HostingOptions } from "@/lib/hosting/fields";
import { guestCounts, isDone, sayDay, sayTime, waNumber, type Visit } from "@/lib/hosting/visit";
import css from "./hosting.module.css";
import { Bar } from "./VisitSheets";

/*
 * The Admin part of Hosting (8 Dec 2026), for the GA and HR team: every visit with its BEO to
 * download, and the lists and the number the app uses. The prototype keeps the settings in
 * memory; the real app keeps them with the rest of Journey's settings.
 */

type View = "kunjungan" | "pengaturan";
type Edit = "relations" | "venues" | "ga" | null;
/** Who runs the app (made-up names; the real list comes from Journey Admin). */
const MANAGERS = ["Rani Contoh · HR", "Joko Contoh · GA"];

const byDate = (a: Visit, b: Visit) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);

/** Hands a text to the browser as a file (the prototype's BEO; the real one is the PDF Journey Admin makes). */
function saveTextFile(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url; link.download = name; document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function HostingAdmin({ visits, today, options, onOptions, onOpen, onSay }: {
  visits: Visit[]; today: string; options: HostingOptions; onOptions(next: HostingOptions): void; onOpen(id: string): void; onSay(text: string): void;
}) {
  const [view, setView] = useState<View>("kunjungan");
  const [filter, setFilter] = useState<"akan" | "selesai">("akan");
  const [pickId, setPickId] = useState<string | null>(null);
  const [edit, setEdit] = useState<Edit>(null);

  const upcoming = visits.filter(visit => !isDone(visit, today)).sort(byDate);
  const finished = visits.filter(visit => isDone(visit, today)).sort((a, b) => byDate(b, a));
  const shown = filter === "akan" ? upcoming : finished;
  const picked = pickId ? visits.find(visit => visit.id === pickId) ?? null : null;

  const download = (visit: Visit, kind: BeoKind) => {
    const name = beoFileName(visit, kind);
    saveTextFile(name, beoText(visit, kind));
    onSay(`${BEO_WORD[kind]} diunduh (${name}). Prototipe: berupa teks contoh; aslinya PDF dari Journey.`);
  };

  return <div className={app.screen}>
    <LargeHead title="Admin" lead="Untuk tim GA dan HR: semua kunjungan, unduh BEO, dan pengaturan aplikasi." />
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
        <RowButton icon={<DoorOpen size={20} />} title="Ruang" value={`${options.venues.length} pilihan`} onClick={() => setEdit("venues")} />
      </Group>
      <Group label="Tim GA" icons note="Kalau nomor diisi, pesan info hosting langsung dikirim ke nomor itu. Kalau kosong, pengirim memilih grup GA di WhatsApp.">
        <RowButton icon={<MessageCircle size={20} />} title="Nomor WhatsApp GA" value={options.gaNumber || "Belum diisi"} onClick={() => setEdit("ga")} />
      </Group>
      <Group label="Pengelola" icons note="Yang bisa membuka bagian Admin ini. Akses diatur di Journey Admin.">
        {MANAGERS.map(name => <RowInfo key={name} icon={<UserRound size={20} />} title={name} />)}
      </Group>
    </>}

    {picked && <Pick<BeoKind | "buka"> title={picked.title} onCancel={() => setPickId(null)}
      options={[
        { value: "lengkap", label: `Unduh ${BEO_WORD.lengkap}`, sub: BEO_HINT.lengkap },
        { value: "penyedia", label: `Unduh ${BEO_WORD.penyedia}`, sub: BEO_HINT.penyedia },
        { value: "buka", label: "Lihat kunjungan" },
      ]}
      onPick={value => { setPickId(null); if (value === "buka") onOpen(picked.id); else download(picked, value); }} />}

    {edit === "relations" && <ListSheet title="Hubungan dengan Werkudara" lead="Pilihan cepat untuk jenis hubungan, mis. Klien atau Partner." items={options.relations} onClose={() => setEdit(null)}
      onSave={relations => { onOptions({ ...options, relations }); setEdit(null); onSay("Daftar hubungan disimpan."); }} />}
    {edit === "venues" && <ListSheet title="Ruang" lead="Ruang yang bisa diminta tamu, mis. Limasan." items={options.venues} onClose={() => setEdit(null)}
      onSave={venues => { onOptions({ ...options, venues }); setEdit(null); onSay("Daftar ruang disimpan."); }} />}
    {edit === "ga" && <GaNumberSheet value={options.gaNumber} onClose={() => setEdit(null)}
      onSave={gaNumber => { onOptions({ ...options, gaNumber }); setEdit(null); onSay(gaNumber ? "Nomor GA disimpan." : "Nomor GA dikosongkan."); }} />}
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

function GaNumberSheet({ value, onSave, onClose }: { value: string; onSave(number: string): void; onClose(): void }) {
  const [number, setNumber] = useState(value);
  const wrong = number.trim() !== "" && !waNumber(number);
  return <Sheet title="Nomor WhatsApp GA" lead={{ kind: "cancel", onClick: onClose }} action={<Bar disabled={wrong} onClick={() => onSave(number.trim())}>Simpan</Bar>}>
    <p className={css.small}>Boleh dikosongkan. Kalau kosong, pesan info hosting dikirim ke grup GA yang dipilih pengirim di WhatsApp.</p>
    <label className={fields.field}><span>Nomor WhatsApp</span>
      <input type="tel" inputMode="tel" value={number} aria-invalid={wrong} aria-describedby={wrong ? "nomor-ga-salah" : undefined} placeholder="Mis. 0812 0000 0000" onChange={event => setNumber(event.target.value)} /></label>
    {wrong && <p id="nomor-ga-salah" className={css.warn} role="status">Nomor HP dengan awalan 08 atau +62.</p>}
  </Sheet>;
}
