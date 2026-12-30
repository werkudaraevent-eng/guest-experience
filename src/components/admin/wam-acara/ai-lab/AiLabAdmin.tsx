"use client";

import { useEffect, useState } from "react";
import { Download, Lock, LockOpen } from "lucide-react";
import { ConsoleButton, ConsoleButtonLink, Pill } from "@/components/console";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { labDownloadName, type LabBoard, type LabHours } from "@/lib/main-wam/ai-lab";
import { fileSizeLabel } from "@/lib/main-wam/wrapped";
import { mainWamAdminApi } from "@/lib/routes";
import isi from "../isi/isi.module.css";
import meals from "../makan/meals-admin.module.css";
import css from "./ai-lab-admin.module.css";

/*
 * Admin WAM 2026 → AI Lab (owner, 30 Dec 2026): when the kelompok can upload, and their files to collect, one by one or all
 * at once. The list reads itself again every half minute while it is on screen.
 */

const POLL_MS = 30_000;
/** Between two downloads of "Unduh semua": browsers drop one that starts while the last is still being asked for. */
const GAP_MS = 1_200;
const when = (iso: string) => new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)).replace(" pukul ", " ");
/** <input type=datetime-local> in Jakarta time ↔ ISO. */
const toLocal = (iso: string) => new Date(Date.parse(iso) + 7 * 3600_000).toISOString().slice(0, 16);
const fromLocal = (value: string) => new Date(`${value}:00+07:00`).toISOString();
const fields = ({ open, close }: LabHours) => ({ open: toLocal(open), close: close ? toLocal(close) : "" });
const PHASES = { belum: { label: "Belum dibuka", tone: "neutral" }, buka: { label: "Dibuka", tone: "ok" }, tutup: { label: "Ditutup", tone: "blue" } } as const;

function save(href: string, name: string) {
  const link = document.createElement("a");
  link.href = href;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
}

export function AiLabAdmin({ initial, preview = false }: { initial: LabBoard | null; preview?: boolean }) {
  const [board, setBoard] = useState(initial);
  const [form, setForm] = useState(() => initial ? fields(initial.hours) : { open: "", close: "" });
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);

  useEffect(() => {
    if (preview) return;
    let live = true;
    // The times being typed stay; only what is shown changes.
    const read = () => { if (document.visibilityState === "visible") adminRequest<LabBoard>(mainWamAdminApi.aiLab).then(({ data }) => { if (live && data) setBoard(data); }).catch(() => undefined); };
    const timer = window.setInterval(read, POLL_MS);
    document.addEventListener("visibilitychange", read);
    return () => { live = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", read); };
  }, [preview]);

  async function change(input: LabHours | { now: "buka" | "tutup" }) {
    if (busy) return;
    if (preview) { setMessage({ text: "Pratinjau: tidak ada yang diubah.", bad: false }); return; }
    setBusy(true); setMessage(null);
    try {
      const { data, message: text } = await adminRequest<LabBoard>(mainWamAdminApi.aiLab, { method: "PATCH", body: JSON.stringify(input) });
      if (data) { setBoard(data); setForm(fields(data.hours)); }
      setMessage({ text: text || "Tersimpan.", bad: false });
    } catch (error) { setMessage({ text: errorMessage(error), bad: true }); }
    finally { setBusy(false); }
  }

  if (!board) return <p className={isi.note} role="alert">AI Lab belum dapat dimuat. Muat ulang halaman ini.</p>;

  const { hours, phase, groups } = board;
  const files = groups.flatMap(group => group.files.map(file => ({ group, file })));
  const sent = groups.filter(group => group.files.length).length;
  const changed = JSON.stringify(form) !== JSON.stringify(fields(hours));

  async function collect() {
    if (preview) { setMessage({ text: "Pratinjau: tidak ada yang diunduh.", bad: false }); return; }
    setMessage(null);
    for (const [index, { group, file }] of files.entries()) {
      setSaving(`Mengunduh ${index + 1} dari ${files.length}`);
      save(mainWamAdminApi.aiLabFile(group.id, file.id), labDownloadName(group.number, file.name));
      await new Promise(done => setTimeout(done, GAP_MS));
    }
    setSaving(null);
    setMessage({ text: `${files.length} file diminta. Kalau browser bertanya, izinkan mengunduh beberapa file.`, bad: false });
  }

  return <div className={meals.page}>
    {message && <p className={message.bad ? meals.bad : meals.ok} role={message.bad ? "alert" : "status"}>{message.text}</p>}
    {!board.storage && <p className={meals.bad} role="alert">Penyimpanan file belum disiapkan, jadi peserta belum bisa mengunggah. Hubungi tim CoE.</p>}

    <section className={meals.card} aria-labelledby="lab-jam">
      <div className={meals.head}>
        <h2 id="lab-jam">Jam unggah</h2>
        <Pill tone={PHASES[phase].tone}>{PHASES[phase].label}</Pill>
      </div>
      <p className={isi.note}>{phase === "belum" ? `Peserta bisa mengunggah mulai ${when(hours.open)} WIB${hours.close ? ` sampai ${when(hours.close)} WIB` : ""}.`
        : phase === "tutup" ? `Ditutup sejak ${when(hours.close!)} WIB. File yang sudah masuk tetap tersimpan.`
          : hours.close ? `Peserta bisa mengunggah sampai ${when(hours.close)} WIB.` : "Peserta bisa mengunggah sampai kamu menutupnya."}</p>
      <form className={meals.closing} onSubmit={event => { event.preventDefault(); if (form.open) void change({ open: fromLocal(form.open), close: form.close ? fromLocal(form.close) : null }); }}>
        <div className={isi.field}>
          <label htmlFor="lab-buka">Buka (WIB)</label>
          <input id="lab-buka" className="input" type="datetime-local" required value={form.open} disabled={busy} onChange={event => setForm(now => ({ ...now, open: event.target.value }))} />
        </div>
        <div className={isi.field}>
          <label htmlFor="lab-tutup">Tutup (WIB)</label>
          <input id="lab-tutup" className="input" type="datetime-local" value={form.close} min={form.open} aria-describedby="lab-tutup-info" disabled={busy} onChange={event => setForm(now => ({ ...now, close: event.target.value }))} />
        </div>
        <ConsoleButton type="submit" variant="primary" disabled={busy || !form.open || !changed}>Simpan jam</ConsoleButton>
      </form>
      <p id="lab-tutup-info" className={isi.hint}>Kosongkan jam tutup kalau ingin menutupnya sendiri. Unggahan yang dimulai sebelum tutup masih diterima, paling lama 30 menit.</p>
      <div className={meals.actions}>
        {phase === "buka"
          ? <ConsoleButton icon={<Lock size={16} />} disabled={busy} onClick={() => void change({ now: "tutup" })}>Tutup sekarang</ConsoleButton>
          : <ConsoleButton icon={<LockOpen size={16} />} disabled={busy} onClick={() => void change({ now: "buka" })}>Buka sekarang</ConsoleButton>}
      </div>
    </section>

    <section className={meals.card} aria-labelledby="lab-file">
      <div className={meals.head}>
        <h2 id="lab-file">{`${sent} dari ${groups.length} kelompok sudah mengunggah`}</h2>
        <ConsoleButton icon={<Download size={16} />} disabled={!files.length || saving !== null} onClick={() => void collect()}>{saving ?? `Unduh semua (${files.length})`}</ConsoleButton>
      </div>
      {groups.length ? <ul className={css.groups}>{groups.map(group => <li key={group.id}>
        <h3>{`Kelompok ${group.number}: ${group.name}`}</h3>
        {group.files.length ? <ul className={css.files}>{group.files.map(file => <li key={file.id}>
          <span className={css.words}><strong>{file.name}</strong><span>{`${fileSizeLabel(file.size)} · ${file.by} · ${when(file.at)}`}</span></span>
          <ConsoleButtonLink href={mainWamAdminApi.aiLabFile(group.id, file.id)} icon={<Download size={16} />} aria-label={`Unduh ${file.name}`}>Unduh</ConsoleButtonLink>
        </li>)}</ul> : <p className={isi.note}>Belum ada file.</p>}
      </li>)}</ul> : <p className={isi.note}>Belum ada kelompok.</p>}
    </section>
  </div>;
}
