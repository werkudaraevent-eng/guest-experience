"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, CloudOff } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { Button } from "@/components/main-wam/ui";
import { useModal } from "@/components/main-wam/ui/useModal";
import { instanWait } from "@/lib/main-wam/momen/stack";
import { UNDO_MS, type InstanSent } from "./instanSent";
import card from "@/components/main-wam/ui/sheet.module.css";
import css from "./instan-sent.module.css";

/**
 * After an Instan is sent (owner, 29 Dec 2026): back on the Instan screen, a small popup says it went and when the next one may
 * go, when Admin set a pause (without one nothing is said about waiting). Under "Lihat Instan" stands Batalkan for its five
 * seconds, then "Ambil lagi", which waits for that pause.
 */
export function InstanSentDialog({ sent, onClose, onUndo, onAgain, demoNow }: {
  sent: InstanSent;
  onClose: () => void;
  onUndo: () => void;
  onAgain: () => void;
  /** Dev preview only: a clock that stands still. */
  demoNow?: number;
}) {
  const t = useT();
  const id = useId();
  const [clock, setClock] = useState(() => Date.now());
  const now = demoNow ?? clock;
  const paused = sent.next > sent.at;
  const left = Math.max(0, sent.next - now);
  const waiting = left > 0;
  const canUndo = now - sent.at < UNDO_MS;
  // The clock runs for Batalkan's five seconds too, also when there is no pause to count.
  const ticking = waiting || canUndo;
  useEffect(() => {
    if (!ticking || demoNow !== undefined) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [ticking, demoNow]);
  const see = useRef<HTMLButtonElement>(null);
  const { dialogRef, titleRef, onKeyDown, onCancel, onBackdropPointerDown, onBackdropClick } = useModal({ open: true, onClose, initialFocus: see });
  const Mark = sent.deferred ? CloudOff : Check;
  return <dialog ref={dialogRef} className={`${card.dialog} ${css.dialog}`} aria-modal="true" aria-labelledby={`${id}-title`} aria-describedby={`${id}-body`}
    onKeyDown={onKeyDown} onCancel={onCancel} onPointerDown={onBackdropPointerDown} onClick={onBackdropClick}>
    <div className={css.inner}>
      <span className={css.photo} data-waiting={sent.deferred ? "" : undefined} aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element -- the photo just made on this phone (object URL) */}
        {sent.thumb && <img src={sent.thumb} alt="" />}
        <i><Mark /></i>
      </span>
      <h2 ref={titleRef} id={`${id}-title`} tabIndex={-1} className={css.title}>{t(sent.deferred ? "momen.instan.kept" : "momen.instan.sent")}</h2>
      <p id={`${id}-body`} className={css.body}>
        {t(sent.deferred ? "momen.cam.sendsOnline" : "momen.instan.sentTo")}
        {paused && <span>{waiting ? t("momen.instan.againIn", { time: instanWait(left) }) : t("momen.instan.againNow")}</span>}
      </p>
      <div className={css.actions}>
        <Button ref={see} block onClick={onClose}>{t("momen.instan.see")}</Button>
        {canUndo
          ? <Button block variant="text" onClick={onUndo}>{t("momen.cam.undo")}</Button>
          : <Button block variant="text" disabled={waiting} onClick={onAgain}>{t("momen.instan.again")}</Button>}
      </div>
    </div>
  </dialog>;
}
