"use client";

import { useState } from "react";
import { Download, Eye, EyeOff, SlidersHorizontal } from "lucide-react";
import { ConsoleButton, ConsoleButtonLink, Pill } from "@/components/console";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { dayClock } from "@/lib/main-wam/panitia/format";
import { waitingCount, type ChoiceResult } from "@/lib/main-wam/pilihan";
import { mainWamAdminApi, mainWamPath } from "@/lib/routes";
import isi from "../isi/isi.module.css";
import css from "./choices-admin.module.css";

/*
 * Admin WAM 2026 → Pilihan peserta (owner, 28 Dec 2026: each peserta picks a meal, shown from the admin):
 * every choice with its switch (Tampilkan / Sembunyikan, with or without a notification), how many picked
 * each option, and by name who picked what and who has not. Names, quota and the closing time are changed in
 * the app (Hasil pilihan → Atur kuota), so there is one place for that.
 */

type Loaded = { migrated: boolean; choices: ChoiceResult[] };

export function ChoicesAdmin({ initial, preview = false, now: nowIso }: { initial: Loaded | null; preview?: boolean; now: string }) {
  const now = new Date(nowIso);
  const [choices, setChoices] = useState(initial?.choices ?? []);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);

  async function show(choice: ChoiceResult, active: boolean, notify: boolean) {
    if (busy) return;
    if (preview) { setMessage({ text: "Pratinjau: tidak ada yang diubah.", bad: false }); return; }
    setBusy(choice.id); setMessage(null);
    try {
      const { data, message: text } = await adminRequest<{ result: ChoiceResult; notified: number | null }>(mainWamAdminApi.choice(choice.id), { method: "PATCH", body: JSON.stringify(active ? { action: "aktif", notify } : { action: "nonaktif" }) });
      if (!data) throw new Error("Jawaban server kosong. Muat ulang halaman ini.");
      setChoices(current => current.map(item => item.id === choice.id ? data.result : item));
      setMessage({ text: `${choice.title}: ${text}`, bad: active && notify && !data.notified });
    } catch (error) {
      setMessage({ text: errorMessage(error), bad: true });
    } finally { setBusy(null); }
  }

  if (!initial) return <p className={isi.note} role="alert">Pilihan belum dapat dimuat. Muat ulang halaman ini.</p>;
  if (!initial.migrated) return <div className={isi.empty}><h2>Menunggu pembaruan sistem</h2><p>Pilihan peserta aktif setelah pembaruan database dijalankan. Hubungi tim CoE.</p></div>;
  if (!choices.length) return <div className={isi.empty}><h2>Belum ada pilihan</h2><p>Menu makan atau kegiatan yang bisa dipilih peserta tampil di sini.</p></div>;
  return <div className={css.page}>
    {choices.some(choice => choice.testing) && <p className={isi.note}>Aplikasi masih mode uji. Pilihan yang ditampilkan hanya terlihat oleh penguji.</p>}
    {message && <p className={message.bad ? css.bad : css.ok} role={message.bad ? "alert" : "status"}>{message.text}</p>}
    {choices.map(choice => <ChoiceCard key={choice.id} choice={choice} now={now} busy={busy !== null} onShow={(active, notify) => void show(choice, active, notify)} />)}
  </div>;
}

function ChoiceCard({ choice, now, busy, onShow }: { choice: ChoiceResult; now: Date; busy: boolean; onShow: (active: boolean, notify: boolean) => void }) {
  const [notify, setNotify] = useState(false);
  const past = Date.parse(choice.closesAt) <= now.getTime();
  const open = choice.active && !choice.closed;
  const waiting = waitingCount(choice);
  const heading = `pilihan-${choice.id}`;
  return <section className={css.card} aria-labelledby={heading}>
    <div className={css.head}>
      <h2 id={heading}>{choice.title}</h2>
      {!choice.active ? <Pill>Tersembunyi</Pill> : choice.closed ? <Pill tone="blue">Ditutup</Pill> : <Pill tone="ok">Tampil</Pill>}
    </div>
    <p className={isi.note}>{`${choice.audience} · ${choice.answered} dari ${choice.reached} sudah memilih · ${past ? "ditutup" : "tutup"} ${dayClock(choice.closesAt, now)} WIB`}</p>

    <ul className={css.options}>
      {choice.options.map(option => <li key={option.id} className={css.option}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a small static file, already at its size */}
        {option.image && <img className={css.photo} src={option.image} alt="" width={240} height={240} loading="lazy" decoding="async" />}
        <div className={css.optionText}>
          <h3>{option.label}</h3>
          {option.people.length > 0 && <p>{option.people.map(person => person.name).join(", ")}</p>}
        </div>
        <span className={css.count}><b>{option.taken}</b>{option.stock === null ? " orang" : ` dari ${option.stock}`}</span>
      </li>)}
    </ul>
    {waiting > 0 && <details className={css.waiting}>
      <summary>{`Belum memilih: ${waiting} orang`}</summary>
      <p>{choice.waiting.map(person => person.name).join(", ")}</p>
    </details>}

    {choice.editable && !open && !past && <label className={css.notify}>
      <input type="checkbox" checked={notify} disabled={busy} onChange={event => setNotify(event.target.checked)} />
      Kirim notifikasi saat ditampilkan
    </label>}
    {!open && past && <p className={isi.note}>Jam tutupnya sudah lewat. Ubah dulu di Atur kuota sebelum ditampilkan lagi.</p>}
    <div className={css.actions}>
      {choice.editable && (open
        ? <ConsoleButton icon={<EyeOff size={16} />} disabled={busy} onClick={() => onShow(false, false)}>Sembunyikan</ConsoleButton>
        : <ConsoleButton variant="primary" icon={<Eye size={16} />} disabled={busy || past} onClick={() => onShow(true, notify)}>{choice.active ? "Buka lagi" : "Tampilkan ke peserta"}</ConsoleButton>)}
      <ConsoleButtonLink href={mainWamAdminApi.choiceExport(choice.id)} icon={<Download size={16} />}>Unduh daftar</ConsoleButtonLink>
      <ConsoleButtonLink href={mainWamPath.choiceEdit(choice.id)} target="_blank" rel="noopener" icon={<SlidersHorizontal size={16} />}>Atur kuota dan jam tutup</ConsoleButtonLink>
    </div>
  </section>;
}
