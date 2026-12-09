"use client";

import { useCallback, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Card, ConsoleButton, PageHeader, Pill } from "@/components/console";
import { Flash, type FlashMessage } from "@/components/hr-admin/Flash";
import type { HostingOptions } from "@/lib/hosting/fields";
import { isGaGroup } from "@/lib/hosting/visit";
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
 * Admin Hosting → Pengaturan (8 Dec 2026): the lists the app offers (relation, rooms), the GA
 * WhatsApp group, and who manages Hosting (read-only: it follows the job in Journey). The
 * prototype keeps the changes in memory only.
 */
export function HostingSettings({ initial, saveOptions, managers = MANAGERS }: {
  initial: HostingOptions;
  /** The real Admin: keeps the options on the server and gives back what was kept. Without it the prototype keeps them in memory. */
  saveOptions?: (next: HostingOptions) => Promise<HostingOptions>;
  /** Who has the Admin menu: the real list in the real Admin, made-up names in the prototype. */
  managers?: { name: string; job: string }[];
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
    <PageHeader title="Pengaturan" subtitle="Pilihan cepat yang muncul di aplikasi Hosting, dan nomor WhatsApp tim GA." />
    <Flash message={message} onClose={clear} />
    <div className={css.stack}>
      <ListCard title="Hubungan dengan Werkudara" lead="Pilihan cepat untuk jenis hubungan tamu, mis. Klien atau Partner. Karyawan tetap boleh menulis sendiri." items={options.relations} onSave={relations => void save({ relations }, "Pilihan hubungan disimpan.")} />
      <ListCard title="Ruang" lead="Ruang yang bisa diminta tamu, mis. Limasan." items={options.venues} onSave={venues => void save({ venues }, "Daftar ruang disimpan.")} />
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
