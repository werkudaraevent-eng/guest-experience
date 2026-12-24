"use client";

import { useId, useState } from "react";
import { Bell, Eye, Send, SlidersHorizontal, Users } from "lucide-react";
import { ConsoleButton, ConsoleButtonLink } from "@/components/console";
import { Sheet, SheetError } from "../isi/Sheet";
import isi from "../isi/isi.module.css";
import {
  BODY_MAX, SPECIAL_LABEL, TITLE_MAX,
  type KirimanData, type KirimanInput, type SpecialAudience, type SpecialKind, type SpecialSend,
} from "@/lib/main-wam/kiriman";
import type { WrappedVideoAdmin } from "@/lib/main-wam/wrapped";
import { mainWamAdminApi, mainWamPath } from "@/lib/routes";
import { WrappedVideoSlot } from "./WrappedVideoSlot";
import css from "./kiriman.module.css";

/*
 * Admin WAM 2026 → Kiriman spesial (owner's decision, 23 Dec 2026): the Undangan Award Night and WAM 2026
 * Wrapped. Each card: what the notification says, who and when, until when the Beranda card stays, and after
 * it went out how many opened it (with one reminder for the rest). "Kirim ke penguji" sends a test; "Kirim
 * sekarang" sends for real, once. The Wrapped card also holds the BOD's closing video (WrappedVideoSlot).
 */

const STATUS_LABEL = { draf: "Draf", terjadwal: "Terjadwal", terkirim: "Terkirim" } as const;
const NOT_SAVED = "Belum tersimpan. Periksa koneksi lalu coba lagi.";
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
/** <input type=datetime-local> in Jakarta time ↔ ISO. */
const toLocal = (iso: string | null) => (iso ? new Date(Date.parse(iso) + 7 * 3600_000).toISOString().slice(0, 16) : "");
const fromLocal = (value: string) => (value ? new Date(`${value}:00+07:00`).toISOString() : null);

export function KirimanAdmin({ initial, preview = false }: { initial: KirimanData | null; preview?: boolean }) {
  const [data, setData] = useState<KirimanData | null>(initial);
  const [editing, setEditing] = useState<SpecialKind | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);

  async function act(input: KirimanInput): Promise<boolean> {
    if (preview) { setMessage({ text: "Pratinjau: tidak ada yang dikirim.", bad: false }); return true; }
    setBusy(true); setMessage(null);
    try {
      const response = await fetch(mainWamAdminApi.specials, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
      const json = await response.json().catch(() => null) as { data?: KirimanData; message?: string; error?: string } | null;
      if (!response.ok) { setMessage({ text: json?.error ?? json?.message ?? NOT_SAVED, bad: true }); return false; }
      if (json?.data) setData(json.data);
      setMessage({ text: json?.message || "Tersimpan.", bad: false });
      return true;
    } catch {
      setMessage({ text: NOT_SAVED, bad: true });
      return false;
    } finally { setBusy(false); }
  }

  if (!data) return <p className={isi.note} role="alert">Kiriman spesial belum dapat dimuat. Muat ulang halaman ini.</p>;
  if (!data.migrated) return <div className={isi.empty}><h2>Menunggu pembaruan sistem</h2><p>Kiriman spesial aktif setelah pembaruan database dijalankan. Hubungi tim CoE.</p></div>;

  const current = data.sends.find(send => send.kind === editing) ?? null;
  return <div className={css.page}>
    <p className={isi.note}>Kartu yang dikirim lewat notifikasi, lalu tampil sebagai kartu khusus di Beranda peserta sampai dibuka. Kiriman terjadwal berangkat begitu ada yang membuka aplikasi atau halaman ini setelah waktunya.</p>
    {message && <p className={message.bad ? css.bad : css.ok} role={message.bad ? "alert" : "status"}>{message.text}</p>}
    <ul className={css.cards}>
      {data.sends.map(send => <KirimanCard key={send.kind} send={send} reach={data.reach} busy={busy}
        onEdit={() => setEditing(send.kind)} onAct={action => void act({ action, kind: send.kind })}
        extra={send.kind === "wrapped" ? <WrappedVideoSlot video={data.video} preview={preview}
          onChange={(video: WrappedVideoAdmin) => setData(current => (current ? { ...current, video } : current))} /> : null} />)}
    </ul>
    {current && <SheetError.Provider value={message?.bad ? message.text : null}>
      <EditSheet send={current} reach={data.reach} busy={busy} onClose={() => setEditing(null)}
        onSave={async input => { if (await act(input)) setEditing(null); }} />
    </SheetError.Provider>}
  </div>;
}

function KirimanCard({ send, reach, busy, onEdit, onAct, extra }: {
  send: SpecialSend; reach: KirimanData["reach"]; busy: boolean;
  onEdit: () => void; onAct: (action: "kirim" | "uji" | "ingatkan") => void; extra?: React.ReactNode;
}) {
  const audienceText = send.audience === "semua" ? `Semua peserta (${reach.semua} orang)` : `Penguji saja (${reach.penguji} orang)`;
  const total = send.opened + send.unopened;
  const percent = total ? Math.round((send.opened / total) * 100) : 0;
  const href = send.kind === "undangan" ? mainWamPath.awardNight : mainWamPath.wrapped;
  return <li className={css.card}>
    <div className={`${css.cover} ${send.kind === "undangan" ? css.coverUndangan : css.coverWrapped}`} aria-hidden>
      <span className={css.coverKick}>{send.kind === "undangan" ? "UNDANGAN" : "WAM 2026"}</span>
      <span className={css.coverTitle}>{send.kind === "undangan" ? "Award Night" : "Wrapped"}</span>
    </div>
    <div className={css.body}>
      <div className={css.head}>
        <h2>{SPECIAL_LABEL[send.kind]}</h2>
        <span className={`${css.status} ${css[`status_${send.status}`]}`}>{STATUS_LABEL[send.status]}</span>
      </div>
      <dl className={css.facts}>
        <dt>Notifikasi</dt><dd><b>{send.title || "Belum diisi"}</b>{send.body && <><br />{send.body}</>}</dd>
        <dt>Penerima</dt><dd>{audienceText}</dd>
        <dt>Dikirim</dt><dd>{send.sentAt ? `${when(send.sentAt)} ke ${send.sentCount} orang` : send.sendAt ? `Dijadwalkan ${when(send.sendAt)}` : "Belum dikirim"}</dd>
        <dt>Kartu Beranda</dt><dd>{send.cardUntil ? `Sampai dibuka, paling lama ${when(send.cardUntil)}` : "Sampai dibuka"}</dd>
        {send.testSentAt && <><dt>Uji coba</dt><dd>Terakhir ke penguji {when(send.testSentAt)}</dd></>}
      </dl>
      {send.sentAt && <div className={css.opened}>
        <div className={css.openedHead}><span>Dibuka {send.opened} dari {total} penerima</span><b>{percent}%</b></div>
        <div className={css.bar} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Sudah dibuka"><span style={{ width: `${percent}%` }} /></div>
        {send.unopened > 0 && <ConsoleButton icon={<Bell size={16} />} disabled={busy} onClick={() => onAct("ingatkan")}>Ingatkan {send.unopened} orang</ConsoleButton>}
      </div>}
      <div className={css.actions}>
        <ConsoleButton icon={<SlidersHorizontal size={16} />} disabled={busy} onClick={onEdit}>Ubah kiriman</ConsoleButton>
        <ConsoleButtonLink href={href} target="_blank" rel="noopener" icon={<Eye size={16} />}>Pratinjau</ConsoleButtonLink>
        <ConsoleButton icon={<Users size={16} />} disabled={busy || !send.title} onClick={() => onAct("uji")}>Kirim ke penguji</ConsoleButton>
        {!send.sentAt && <ConsoleButton variant="primary" icon={<Send size={16} />} disabled={busy || !send.title}
          onClick={() => { if (window.confirm(`Kirim ${SPECIAL_LABEL[send.kind]} sekarang ke ${audienceText}? Kiriman ini hanya bisa dikirim sekali.`)) onAct("kirim"); }}>
          Kirim sekarang
        </ConsoleButton>}
      </div>
      {extra}
    </div>
  </li>;
}

function EditSheet({ send, reach, busy, onClose, onSave }: {
  send: SpecialSend; reach: KirimanData["reach"]; busy: boolean; onClose: () => void; onSave: (input: KirimanInput) => void;
}) {
  const id = useId();
  const [title, setTitle] = useState(send.title);
  const [body, setBody] = useState(send.body);
  const [audience, setAudience] = useState<SpecialAudience>(send.audience);
  const [scheduled, setScheduled] = useState(Boolean(send.sendAt));
  const [sendAt, setSendAt] = useState(toLocal(send.sendAt));
  const [cardUntil, setCardUntil] = useState(toLocal(send.cardUntil));
  const sent = Boolean(send.sentAt);
  const ready = title.trim() && body.trim() && (!scheduled || sendAt);
  return <Sheet title="Ubah kiriman" subtitle={SPECIAL_LABEL[send.kind]} busy={busy} onClose={onClose}
    onSubmit={() => ready && onSave({ action: "simpan", kind: send.kind, title, body, audience, sendAt: scheduled ? fromLocal(sendAt) : null, cardUntil: fromLocal(cardUntil) })}
    footer={<>
      <ConsoleButton disabled={busy} onClick={onClose}>Batal</ConsoleButton>
      <ConsoleButton type="submit" variant="primary" disabled={!ready || busy}>{busy ? "Menyimpan" : scheduled && !sent ? "Simpan jadwal" : "Simpan"}</ConsoleButton>
    </>}>
    <fieldset className={`${isi.field} ${css.fieldset}`} disabled={sent}>
      <legend className={isi.label}>Penerima</legend>
      <div className={isi.segmentedField}>
        <label className={isi.segment}><input type="radio" name={`${id}-aud`} checked={audience === "penguji"} onChange={() => setAudience("penguji")} />Penguji saja ({reach.penguji})</label>
        <label className={isi.segment}><input type="radio" name={`${id}-aud`} checked={audience === "semua"} onChange={() => setAudience("semua")} />Semua peserta ({reach.semua})</label>
      </div>
      {sent && <p className={isi.hint}>Sudah terkirim; penerima tidak bisa diubah lagi.</p>}
    </fieldset>
    {!sent && <fieldset className={`${isi.field} ${css.fieldset}`}>
      <legend className={isi.label}>Waktu kirim</legend>
      <div className={isi.segmentedField}>
        <label className={isi.segment}><input type="radio" name={`${id}-when`} checked={!scheduled} onChange={() => setScheduled(false)} />Kirim manual</label>
        <label className={isi.segment}><input type="radio" name={`${id}-when`} checked={scheduled} onChange={() => setScheduled(true)} />Jadwalkan</label>
      </div>
      {scheduled && <input id={`${id}-at`} aria-label="Waktu kirim (WIB)" className="input" type="datetime-local" value={sendAt} onChange={event => setSendAt(event.target.value)} />}
      <p className={isi.hint}>{scheduled ? "Waktu WIB. Berangkat saat ada yang membuka aplikasi atau halaman ini setelah waktunya." : "Kirim dengan tombol Kirim sekarang di kartu."}</p>
    </fieldset>}
    <div className={isi.field}>
      <label htmlFor={`${id}-title`}>Judul notifikasi</label>
      <input id={`${id}-title`} className="input" value={title} maxLength={TITLE_MAX} onChange={event => setTitle(event.target.value)} />
    </div>
    <div className={isi.field}>
      <label htmlFor={`${id}-body`}>Isi notifikasi</label>
      <textarea id={`${id}-body`} className="textarea" value={body} maxLength={BODY_MAX} onChange={event => setBody(event.target.value)} />
      <p className={isi.hint}>{body.length} dari {BODY_MAX} karakter</p>
    </div>
    <div className={isi.field}>
      <label htmlFor={`${id}-until`}>Kartu Beranda tampil paling lama sampai (WIB, boleh kosong)</label>
      <input id={`${id}-until`} className="input" type="datetime-local" value={cardUntil} onChange={event => setCardUntil(event.target.value)} />
      <p className={isi.hint}>Kosong: kartu tampil sampai peserta membukanya.</p>
    </div>
    <div className={isi.field}>
      <span className={isi.label}>Pratinjau notifikasi</span>
      <div className={css.push}><span className={css.pushIcon} aria-hidden>W</span><div><b>{title || "Judul notifikasi"}</b><p>{body || "Isi notifikasi"}</p></div></div>
    </div>
  </Sheet>;
}
