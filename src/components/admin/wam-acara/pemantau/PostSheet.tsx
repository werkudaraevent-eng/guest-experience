"use client";

import { useState } from "react";
import { Eye, EyeOff, ImageIcon, Trash2 } from "lucide-react";
import { AdminApiError, errorMessage } from "@/components/admin/shared/api";
import { Sheet } from "@/components/admin/shared/Sheet";
import { ConsoleButton, Pill } from "@/components/console";
import { Notice } from "@/components/ui";
import { contentKindLabels, decisionsFor, hideReasonsOf, judgementsFor, stateCell, type ContentRow, type DecisionRequest, type HideReason, type Judgement } from "@/lib/main-wam/admin/pemantau";
import { effectiveVerdict, type PostDecision } from "@/lib/main-wam/kualitas";
import { adminWhen } from "@/lib/main-wam/modul/admin";
import { moderationReasonLabels } from "@/lib/main-wam/panitia/moderation";
import { MODERATION_NOTE_MAX } from "@/lib/main-wam/panitia/schemas";
import { mainWamAdminApi } from "@/lib/routes";
import { PointCell } from "./PointCell";
import { VerdictPill } from "./VerdictPill";
import css from "./pemantau.module.css";

type Decide = (request: DecisionRequest) => Promise<void>;

/**
 * One post as people see it (owner, 31 Dec 2026: "ada terlihat postingannya dan bisa kita sembunyikan juga kontennya"):
 * the whole picture, all of the words, its comments, and Sembunyikan, Tampilkan lagi or Hapus. A comment opens with the post it is on.
 */
export function PostSheet({ row, content, live, onPerson, onPost, onDecide, onJudge, onReload, onClose }: {
  row: ContentRow; content: readonly ContentRow[]; live: boolean; onPerson: (id: string) => void; onPost: (key: string) => void; onDecide: Decide; onJudge: (judgement: Judgement) => Promise<void>; onReload: () => void; onClose: () => void;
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
        {(row.kind === "timeline" || row.check) && <Quality row={row} onJudge={onJudge} />}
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

const judgeWords: Record<PostDecision, { verb: string; said: string }> = {
  wajar: { verb: "Tandai wajar", said: "Ditandai wajar" }, spam: { verb: "Tandai spam", said: "Ditandai spam" }, ai: { verb: "Tandai buatan AI", said: "Ditandai buatan AI" },
};

/** What the AI made of the post, what the panitia said, and the points that hang on it. Each mark can be changed again, so none asks first. */
function Quality({ row, onJudge }: { row: ContentRow; onJudge: (judgement: Judgement) => Promise<void> }) {
  const [busy, setBusy] = useState<PostDecision | null>(null);
  const [error, setError] = useState("");
  const { check, held = 0 } = row;
  const choices = judgementsFor(row);
  const doubted = effectiveVerdict(check) === "ragu";
  async function mark(as: PostDecision) {
    if (busy) return;
    setBusy(as); setError("");
    try { await onJudge({ key: row.key, as }); }
    catch (problem) { setError(errorMessage(problem)); }
    finally { setBusy(null); }
  }
  return <section className={css.section} aria-label="Penilaian">
    <div className={css.byline}><h3>Penilaian</h3><VerdictPill row={row} /></div>
    {check?.verdict && <p className={css.note}>AI: {check.reason || "Tanpa alasan."} Skor spam {check.spam ?? 0}, skor buatan AI {check.ai ?? 0}.{typeof check.face === "boolean" && (check.face ? " Ada wajah orang." : " Tanpa wajah orang.")}</p>}
    {check?.decision && <p className={css.note}>{judgeWords[check.decision.as].said} oleh {check.decision.by ?? "super admin"}, {adminWhen(check.decision.at)}.</p>}
    {held > 0 && <p className={css.note}>{held.toLocaleString("id-ID")} poin ditahan. Postingannya tetap tampil.</p>}
    {doubted && <p className={css.note}>Selama ragu poinnya kecil. Tandai wajar untuk memberi poin penuh{check?.bonus ? ` dan bonus syukur ${check.bonus.toLocaleString("id-ID")}` : ""}.</p>}
    {error && <Notice tone="error">{error}</Notice>}
    {choices.length > 0 && <div className={css.buttons}>{choices.map(as => <ConsoleButton key={as} disabled={busy !== null} onClick={() => void mark(as)}>{busy === as ? "Menyimpan" : `${judgeWords[as].verb}${as === "wajar" && held > 0 ? ", kembalikan poin" : ""}`}</ConsoleButton>)}</div>}
  </section>;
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

const words = {
  sembunyikan: { verb: "Sembunyikan", busy: "Menyembunyikan", Icon: EyeOff },
  hapus: { verb: "Hapus", busy: "Menghapus", Icon: Trash2 },
} as const;
type Asked = keyof typeof words;

/** What the decision does, said before it is taken. */
const effect = (action: Asked, comment: boolean) => action === "sembunyikan"
  ? comment ? "Komentar hilang dari aplikasi peserta, dan poin komentarnya ikut dihitung ulang. Bisa ditampilkan lagi."
    : "Postingan hilang dari aplikasi peserta dan poinnya ditarik. Kalau ditampilkan lagi, poinnya kembali. Pengunggah tidak mendapat notifikasi, keterangannya ada di riwayat poin mereka."
  : comment ? "Komentar hilang dari aplikasi peserta dan tidak bisa ditampilkan lagi. Poin komentarnya dihitung ulang. Tulisannya tetap tercatat di Pemantau."
    : "Foto, tulisan, komentar, dan poinnya dihapus permanen dan tidak bisa dikembalikan. Pengunggah tidak mendapat notifikasi, keterangannya ada di riwayat poin mereka.";

/** Sembunyikan and Hapus (each asks once, with a reason if they like) or Tampilkan lagi; for a proof, where it is judged instead. */
function DecideRow({ row, onDecide, onReload, small = false }: { row: ContentRow; onDecide: Decide; onReload: () => void; small?: boolean }) {
  const [asking, setAsking] = useState<Asked | null>(null);
  const [reason, setReason] = useState<HideReason | "">("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const actions = decisionsFor(row);
  const comment = row.kind === "komentar";
  const thing = comment ? "komentar" : "postingan";

  async function send(action: DecisionRequest["action"]) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      await onDecide({ key: row.key, action, from: row.state as DecisionRequest["from"], reason: action === "tampilkan" ? null : reason || null, note: action === "tampilkan" ? "" : note });
      setAsking(null); setReason(""); setNote("");
    } catch (problem) {
      setError(errorMessage(problem));
      // Someone else decided first, or only half of it was done: show what it is now.
      if (problem instanceof AdminApiError) onReload();
    } finally { setBusy(false); }
  }

  if (!actions.length) return row.state === "dihapus" || comment ? null : <p className={css.note}>Bukti misi dan game tidak bisa disembunyikan atau dihapus dari sini, karena statusnya menentukan poin.</p>;
  const asked = asking && words[asking];
  return <div className={css.decide}>
    {row.hidden && <p className={css.hiddenNote}>{[`Disembunyikan${row.hidden.by ? ` ${row.hidden.by}` : ""}`, row.hidden.at && adminWhen(row.hidden.at), row.hidden.reason].filter(Boolean).join(" · ")}</p>}
    {error && <Notice tone="error">{error}</Notice>}
    {asking && asked ? <div className={css.form} role="group" aria-label={`${asked.verb} ${thing} ${row.person}`}>
      <p className={css.note}>{effect(asking, comment)}</p>
      <label>Alasan (boleh kosong)<select className={css.select} value={reason} onChange={event => setReason(event.target.value as HideReason | "")}>
        <option value="">Tanpa alasan</option>{hideReasonsOf(row.kind).map(key => <option key={key} value={key}>{moderationReasonLabels[key]}</option>)}
      </select></label>
      <label>Catatan, hanya panitia yang melihat<input value={note} maxLength={MODERATION_NOTE_MAX} autoComplete="off" onChange={event => setNote(event.target.value)} /></label>
      <div className={css.buttons}>
        <ConsoleButton variant="primary" icon={<asked.Icon size={16} aria-hidden />} disabled={busy} onClick={() => void send(asking)}>{busy ? asked.busy : `${asked.verb} ${thing}${asking === "hapus" ? " permanen" : ""}`}</ConsoleButton>
        <ConsoleButton disabled={busy} onClick={() => setAsking(null)}>Batal</ConsoleButton>
      </div>
    </div> : <div className={css.buttons}>
      {actions.map(action => action === "tampilkan"
        ? <ConsoleButton key={action} icon={<Eye size={16} aria-hidden />} disabled={busy} onClick={() => void send(action)}>{busy ? "Menampilkan" : "Tampilkan lagi"}</ConsoleButton>
        : small ? <button key={action} type="button" className={css.link} disabled={busy} onClick={() => setAsking(action)}>{words[action].verb}</button>
          : <Ask key={action} action={action} disabled={busy} onAsk={setAsking} />)}
    </div>}
  </div>;
}

function Ask({ action, disabled, onAsk }: { action: Asked; disabled: boolean; onAsk: (action: Asked) => void }) {
  const { verb, Icon } = words[action];
  return <ConsoleButton icon={<Icon size={16} aria-hidden />} disabled={disabled} onClick={() => onAsk(action)}>{verb}</ConsoleButton>;
}
