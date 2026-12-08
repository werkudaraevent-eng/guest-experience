"use client";

import { useState } from "react";
import { BellRing, CalendarDays, CircleCheck, DoorOpen, Handshake, MessageCircle, Plus, Trash2, UserRound } from "lucide-react";
import { Empty, Group, Pick, RowButton, RowInfo, Segmented, Sheet } from "@/components/hr/ui";
import app from "@/components/hr/app.module.css";
import fields from "@/components/hr/absen.module.css";
import { BEO_HINT, BEO_WORD, beoFileName, beoText } from "@/lib/hosting/beo";
import { saveBlob, saveTextFile } from "@/lib/hosting/download";
import type { HostingOptions } from "@/lib/hosting/fields";
import { guestCounts, isDone, isGaGroup, sayDay, sayTime, type Visit } from "@/lib/hosting/visit";
import { hostingApi } from "@/lib/routes";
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


export function HostingAdmin({ visits, today, options, onOptions, onOpen, onSay, real = false }: {
  visits: Visit[]; today: string; options: HostingOptions; onOptions(next: HostingOptions): void; onOpen(id: string): void; onSay(text: string, problem?: boolean): void;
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
    saveTextFile(name, beoText(visit));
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
        <RowButton icon={<DoorOpen size={20} />} title="Ruang" value={`${options.venues.length} pilihan`} onClick={() => setEdit("venues")} />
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
    {edit === "venues" && <ListSheet title="Ruang" lead="Ruang yang bisa diminta tamu, mis. Limasan." items={options.venues} onClose={() => setEdit(null)}
      onSave={venues => { onOptions({ ...options, venues }); setEdit(null); onSay("Daftar ruang disimpan."); }} />}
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
