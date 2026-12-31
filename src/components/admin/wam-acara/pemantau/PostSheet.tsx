"use client";

import { useState } from "react";
import { Eye, EyeOff, ImageIcon } from "lucide-react";
import { AdminApiError, errorMessage } from "@/components/admin/shared/api";
import { Sheet } from "@/components/admin/shared/Sheet";
import { ConsoleButton, Pill } from "@/components/console";
import { Notice } from "@/components/ui";
import { contentKindLabels, decisionFor, hideReasonsOf, stateCell, type ContentRow, type DecisionRequest, type HideReason } from "@/lib/main-wam/admin/pemantau";
import { adminWhen } from "@/lib/main-wam/modul/admin";
import { moderationReasonLabels } from "@/lib/main-wam/panitia/moderation";
import { MODERATION_NOTE_MAX } from "@/lib/main-wam/panitia/schemas";
import { mainWamAdminApi } from "@/lib/routes";
import { PointCell } from "./PointCell";
import css from "./pemantau.module.css";

type Decide = (request: DecisionRequest) => Promise<void>;

/**
 * One post as people see it (owner, 31 Dec 2026: "ada terlihat postingannya dan bisa kita sembunyikan juga kontennya"):
 * the whole picture, all of the words, its comments, and Sembunyikan or Tampilkan lagi. A comment opens with the post it is on.
 */
export function PostSheet({ row, content, live, onPerson, onPost, onDecide, onReload, onClose }: {
  row: ContentRow; content: readonly ContentRow[]; live: boolean; onPerson: (id: string) => void; onPost: (key: string) => void; onDecide: Decide; onReload: () => void; onClose: () => void;
}) {
  const parent = row.on ? content.find(item => item.key === row.on) : undefined;
  const comments = content.filter(item => item.on === row.key).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const pictured = row.photo ? row : parent;
  const social = row.kind === "timeline" || row.kind === "instan";
  return <Sheet title={`${contentKindLabels[row.kind]} ${row.person}`} onClose={onClose} wide>
    <div className={css.postView} data-photo={pictured ? "" : undefined}>
      {pictured && <Large key={pictured.key} row={pictured} live={live} />}
      <div className={css.about}>
        <div className={css.byline}>
          <button type="button" className={css.name} onClick={() => onPerson(row.personId)}>{row.person}</button>
          <span>{row.group ?? "Di luar kelompok"}</span><span>{adminWhen(row.at)}</span><Pill tone={stateCell(row).tone}>{stateCell(row).label}</Pill>
        </div>
        {row.title && <strong>{row.title}</strong>}
        {(row.text || !row.title) && <p className={css.caption}>{row.text || <span className={css.none}>Tanpa caption</span>}</p>}
        <dl className={css.facts}><div><dt>Poin</dt><dd><PointCell row={row} /></dd></div></dl>
        <DecideRow row={row} onDecide={onDecide} onReload={onReload} />
        {parent && <section className={css.section}>
          <h3>Di postingan {parent.person}</h3>
          <p className={css.note}>{parent.text || "Tanpa caption"}</p>
          <button type="button" className={css.link} style={{ justifySelf: "start" }} onClick={() => onPost(parent.key)}>Buka postingan</button>
        </section>}
        {social && (row.kind === "timeline" || comments.length > 0) && <section className={css.section}>
          <h3>Komentar ({comments.length})</h3>
          {!comments.length && <p className={css.note}>Belum ada komentar di postingan ini.</p>}
          <ul className={css.comments}>{comments.map(comment => <li key={comment.key}>
            <div className={css.byline}><button type="button" className={css.name} onClick={() => onPerson(comment.personId)}>{comment.person}</button><span>{adminWhen(comment.at)}</span>{comment.state !== "tampil" && <Pill tone={stateCell(comment).tone}>{stateCell(comment).label}</Pill>}</div>
            <p>{comment.text}</p>
            <DecideRow row={comment} onDecide={onDecide} onReload={onReload} small />
          </li>)}</ul>
        </section>}
      </div>
    </div>
  </Sheet>;
}

function Large({ row, live }: { row: ContentRow; live: boolean }) {
  const [failed, setFailed] = useState(false);
  const address = mainWamAdminApi.monitorPhoto(row.key);
  if (!live || failed) return <div className={css.large}><span><ImageIcon size={28} aria-hidden /><br />{failed ? "Foto belum bisa dibuka." : "Foto contoh"}</span></div>;
  return <a className={css.large} href={address} target="_blank" rel="noreferrer" aria-label={`Buka foto ${row.person} ukuran penuh`}>
    {/* eslint-disable-next-line @next/next/no-img-element -- a redirect to a short-lived storage address */}
    <img src={address} alt={row.text || `Foto dari ${row.person}`} onError={() => setFailed(true)} />
  </a>;
}

/** Sembunyikan (asks once, with a reason if they like) or Tampilkan lagi; for a proof, where it is judged instead. */
function DecideRow({ row, onDecide, onReload, small = false }: { row: ContentRow; onDecide: Decide; onReload: () => void; small?: boolean }) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState<HideReason | "">("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const action = decisionFor(row);
  const comment = row.kind === "komentar";
  const thing = comment ? "komentar" : "postingan";

  async function send() {
    if (!action || busy) return;
    setBusy(true); setError("");
    try {
      await onDecide({ key: row.key, action, from: row.state as DecisionRequest["from"], reason: action === "sembunyikan" ? reason || null : null, note: action === "sembunyikan" ? note : "" });
      setAsking(false); setReason(""); setNote("");
    } catch (problem) {
      setError(errorMessage(problem));
      // Someone else decided first: show what it is now.
      if (problem instanceof AdminApiError && (problem.status === 409 || problem.status === 404)) onReload();
    } finally { setBusy(false); }
  }

  if (!action) return row.state === "dihapus" || comment ? null : <p className={css.note}>Bukti misi dan game tidak bisa disembunyikan dari sini, karena statusnya menentukan poin.</p>;
  return <div className={css.decide}>
    {row.hidden && <p className={css.hiddenNote}>{[`Disembunyikan${row.hidden.by ? ` ${row.hidden.by}` : ""}`, row.hidden.at && adminWhen(row.hidden.at), row.hidden.reason].filter(Boolean).join(" · ")}</p>}
    {error && <Notice tone="error">{error}</Notice>}
    {action === "tampilkan" ? <ConsoleButton icon={<Eye size={16} aria-hidden />} disabled={busy} onClick={() => void send()}>{busy ? "Menampilkan" : "Tampilkan lagi"}</ConsoleButton>
      : !asking ? small ? <button type="button" className={css.link} onClick={() => setAsking(true)}>Sembunyikan</button>
        : <ConsoleButton icon={<EyeOff size={16} aria-hidden />} onClick={() => setAsking(true)}>Sembunyikan</ConsoleButton>
        : <div className={css.form} role="group" aria-label={`Sembunyikan ${thing} ${row.person}`}>
          <p className={css.note}>{comment ? "Komentar hilang dari aplikasi peserta, dan poin komentarnya ikut dihitung ulang." : "Postingan hilang dari aplikasi peserta. Poinnya tidak berubah. Pengunggah mendapat notifikasi bahwa fotonya disembunyikan panitia, tanpa alasan di bawah ini."}</p>
          <label>Alasan (boleh kosong)<select className={css.select} value={reason} onChange={event => setReason(event.target.value as HideReason | "")}>
            <option value="">Tanpa alasan</option>{hideReasonsOf(row.kind).map(key => <option key={key} value={key}>{moderationReasonLabels[key]}</option>)}
          </select></label>
          <label>Catatan, hanya panitia yang melihat<input value={note} maxLength={MODERATION_NOTE_MAX} autoComplete="off" onChange={event => setNote(event.target.value)} /></label>
          <div className={css.buttons}>
            <ConsoleButton variant="primary" icon={<EyeOff size={16} aria-hidden />} disabled={busy} onClick={() => void send()}>{busy ? "Menyembunyikan" : `Sembunyikan ${thing}`}</ConsoleButton>
            <ConsoleButton disabled={busy} onClick={() => setAsking(false)}>Batal</ConsoleButton>
          </div>
        </div>}
  </div>;
}
