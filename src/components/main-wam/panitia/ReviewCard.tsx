"use client";

import { useState, type ReactNode } from "react";
import { Check, RotateCcw, X } from "lucide-react";
import { Banner, Button, Sheet } from "@/components/main-wam/ui";
import css from "./review.module.css";

/*
 * One photo to judge, the same for Night Bingo, Wahana and Foto misi: the photo whole, what it is for and whose, then
 * Tolak and Setujui side by side. Tolak always asks why, because the participant reads the reason and sends another.
 */
export function ReviewCard({ photo, alt, title, team, children, busy, approving, onApprove, onReject }: {
  /** Null: the photo cannot be opened now. Undefined: this one was sent without a photo. */
  photo?: string | null;
  alt: string;
  title: string;
  team: string;
  /** Lines under the title. */
  children?: ReactNode;
  busy: boolean;
  approving: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  return <section className={css.card} aria-label={`${team}, ${title}`}>
    {photo !== undefined && <ReviewPhoto photo={photo} alt={alt} />}
    <div className={css.words}>
      <h2 className={css.title}>{title}</h2>
      <p className={css.team}>{team}</p>
      {children}
    </div>
    <div className={css.actions}>
      <Button variant="danger-outline" icon={<X />} disabled={busy} onClick={onReject}>Tolak</Button>
      <Button icon={<Check />} loading={approving} disabled={busy && !approving} onClick={onApprove}>Setujui</Button>
    </div>
  </section>;
}

/** A photo already approved: whose it is, and the way to take the approval back. The screen asks first (UNDO_ASK). */
export function ApprovedCard({ photo, alt, title, team, children, busy, undoing, onUndo }: {
  photo: string | null; alt: string; title: string; team: string; children?: ReactNode; busy: boolean; undoing: boolean; onUndo: () => void;
}) {
  return <section className={css.card} aria-label={`${team}, ${title}`}>
    <ReviewPhoto photo={photo} alt={alt} />
    <div className={css.words}><h2 className={css.title}>{title}</h2><p className={css.team}>{team}</p>{children}</div>
    <Button block variant="secondary" icon={<RotateCcw />} loading={undoing} disabled={busy && !undoing} onClick={onUndo}>Batalkan persetujuan</Button>
  </section>;
}
export const UNDO_ASK = { title: "Batalkan persetujuan foto ini?", confirmLabel: "Batalkan persetujuan", cancelLabel: "Tidak jadi" } as const;

/** The photo whole; a tap opens it large. A private photo behind a short-lived storage address: a plain <img>. */
export function ReviewPhoto({ photo, alt }: { photo: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!photo) return <Banner tone="warning">Foto belum dapat dibuka. Muat ulang halaman ini.</Banner>;
  if (failed) return <div className={css.failed}>
    <p className={css.line}>Foto belum bisa dimuat. Periksa sinyal, lalu coba lagi.</p>
    <Button size="m" variant="secondary" onClick={() => setFailed(false)}>Muat ulang foto</Button>
  </div>;
  // eslint-disable-next-line @next/next/no-img-element
  return <a className={css.photo} href={photo} target="_blank" rel="noreferrer"><img src={photo} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} /></a>;
}

/** Why a photo is refused: one tap on a reason sends it. `sending`: the reason on its way. */
export function ReasonSheet({ open, subject, reasons, busy, sending, onClose, onPick }: {
  open: boolean;
  subject?: string;
  reasons: readonly string[];
  busy: boolean;
  sending: string | null;
  onClose: () => void;
  onPick: (reason: string) => void;
}) {
  return <Sheet open={open} onClose={onClose} locked={busy} title="Kenapa ditolak?" subtitle={subject}>
    <div className={css.reasons}>
      <p className={css.line}>Peserta membaca alasan ini, lalu bisa mengirim foto baru.</p>
      {reasons.map(reason => <Button key={reason} block variant="secondary" loading={sending === reason} disabled={busy && sending !== reason} onClick={() => onPick(reason)}>{reason}</Button>)}
    </div>
  </Sheet>;
}
