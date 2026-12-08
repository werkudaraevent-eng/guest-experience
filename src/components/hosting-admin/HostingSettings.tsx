"use client";

import { useCallback, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Card, ConsoleButton, PageHeader, Pill } from "@/components/console";
import { Flash, type FlashMessage } from "@/components/hr-admin/Flash";
import type { HostingOptions } from "@/lib/hosting/fields";
import { waNumber } from "@/lib/hosting/visit";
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
 * Admin Hosting → Pengaturan (8 Dec 2026): the lists the app offers (relation, rooms), the GA
 * WhatsApp number, and who manages Hosting (read-only: it follows the job in Journey). The
 * prototype keeps the changes in memory only.
 */
export function HostingSettings({ initial }: { initial: HostingOptions }) {
  const [options, setOptions] = useState(initial);
  const [number, setNumber] = useState(initial.gaNumber);
  const [message, setMessage] = useState<FlashMessage>(null);
  const clear = useCallback(() => setMessage(null), []);
  const wrong = number.trim() !== "" && !waNumber(number);
  const save = (next: Partial<HostingOptions>, text: string) => { setOptions(current => ({ ...current, ...next })); setMessage({ tone: "success", text: `${text} Prototipe: tersimpan di layar ini saja.` }); };

  return <>
    <PageHeader title="Pengaturan" subtitle="Pilihan cepat yang muncul di aplikasi Hosting, dan nomor WhatsApp tim GA." />
    <Flash message={message} onClose={clear} />
    <div className={css.stack}>
      <ListCard title="Hubungan dengan Werkudara" lead="Pilihan cepat untuk jenis hubungan tamu, mis. Klien atau Partner. Karyawan tetap boleh menulis sendiri." items={options.relations} onSave={relations => save({ relations }, "Pilihan hubungan disimpan.")} />
      <ListCard title="Ruang" lead="Ruang yang bisa diminta tamu, mis. Limasan." items={options.venues} onSave={venues => save({ venues }, "Daftar ruang disimpan.")} />
      <Card title="Nomor WhatsApp GA">
        <p className={css.small}>Boleh dikosongkan. Kalau kosong, pesan info hosting dikirim ke grup GA yang dipilih pengirim di WhatsApp.</p>
        <div className={css.addLine}>
          <label className={css.field}>Nomor WhatsApp
            <input type="tel" inputMode="tel" value={number} placeholder="Mis. 0812 0000 0000" aria-invalid={wrong} aria-describedby={wrong ? "nomor-ga-salah" : undefined} onChange={event => setNumber(event.target.value)} /></label>
          <ConsoleButton variant="primary" disabled={wrong || number.trim() === options.gaNumber} onClick={() => save({ gaNumber: number.trim() }, "Nomor GA disimpan.")}>Simpan</ConsoleButton>
        </div>
        {wrong && <p id="nomor-ga-salah" className={css.warn} role="status">Nomor HP dengan awalan 08 atau +62.</p>}
      </Card>
      <Card title="Siapa yang mengelola">
        <p className={css.small}>Tidak ditambah satu per satu. Menu Admin Hosting muncul sendiri untuk karyawan yang jabatannya HR atau General Affair di daftar karyawan Journey, dan hilang saat jabatannya berubah.</p>
        <ul className={css.managers} aria-label="Pengelola Hosting">{MANAGERS.map(person => <li key={person.name}><span>{person.name}</span><Pill tone="blue">{person.job}</Pill></li>)}</ul>
      </Card>
    </div>
  </>;
}
