"use client";

import { CalendarDays, CalendarPlus, ChevronRight, Clock, MapPin, ScanFace, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { INVITE_EVENT, INVITE_TAGLINE, INVITE_TEASER, dateLong, timeSpan, type InvitationData, type RsvpStatus } from "@/lib/pra-wam/invitation";
import { praWamApi } from "@/lib/routes";
import { errorText, praWamRequest } from "../api";
import s from "./invitation.module.css";

/*
 * Undangan ITAMxBOD 2026 (14 Des 2026). It opens full-screen over Beranda for everyone who has one and
 * has not answered yet: the cover first (the Werkudara mark in a gold seal, over the closed door of the ITAM key visual), a tap opens the invitation
 * with their name, department, day, session and place, and the person's tokoh as a dark silhouette.
 * "Konfirmasi Hadir" or "Berhalangan" saves at once; after "Hadir" the calendar file is offered and
 * check-in is said to be on the tablet (the face check-in that exists). Closing it leaves a card
 * "Undanganmu" on Beranda that opens it again; closing before answering keeps it away for this visit only.
 */

const closedKey = (sessionId: string) => `wk-undangan-${sessionId}`;
/** "Closed once this visit" lives in sessionStorage; this tiny store lets the component read it without a setState in an effect. */
const closedListeners = new Set<() => void>();
const subscribeClosed = (listener: () => void) => { closedListeners.add(listener); return () => { closedListeners.delete(listener); }; };
const setClosed = (sessionId: string, closed: boolean) => {
  if (closed) sessionStorage.setItem(closedKey(sessionId), "1"); else sessionStorage.removeItem(closedKey(sessionId));
  closedListeners.forEach(listener => listener());
};
const ANSWER_LABEL: Record<RsvpStatus, string> = { hadir: "Hadir", izin: "Berhalangan" };

/** The Werkudara mark drawn in the colour of the text around it (public/werkudara-mark.png as a mask). */
function Mark({ className }: { className?: string }) {
  return <span className={`${s.mark} ${className ?? ""}`} aria-hidden />;
}

/** The silhouette stand-in for a person with no tokoh yet: a figure in a pointed hat, drawn dark. */
function Shadow() {
  return <svg className={s.shadowArt} viewBox="0 0 280 340" fill="none" aria-hidden>
    <ellipse cx="140" cy="142" rx="108" ry="28" fill="#1a0602" stroke="rgba(255,230,200,0.12)" strokeWidth="1.5" />
    <path d="M84 134 C94 82 128 42 178 18 C168 62 178 96 196 134 Z" fill="#160501" stroke="rgba(255,230,200,0.1)" strokeWidth="1.5" />
    <circle cx="140" cy="176" r="46" fill="#1e0702" />
    <path d="M78 232 C92 212 114 206 140 206 C166 206 188 212 202 232 L222 330 L58 330 Z" fill="#160501" />
  </svg>;
}

/** `save` and `calendarHref` stand in for the real API only in the dev preview (no sign-in there). */
export function Invitation({ data, save, calendarHref }: { data: InvitationData; save?: (status: RsvpStatus) => Promise<void>; calendarHref?: string }) {
  const [response, setResponse] = useState<RsvpStatus | null>(data.response);
  // Open at first sight when not answered; closed once, it stays closed for this visit (sessionStorage).
  const [wanted, setOpen] = useState(data.response === null);
  const closedBefore = useSyncExternalStore(subscribeClosed, () => !!sessionStorage.getItem(closedKey(data.sessionId)), () => false);
  const open = wanted && !closedBefore;
  const [stage, setStage] = useState<"cover" | "invite">("cover");
  // After an answer, "Ubah jawaban" brings the two buttons back without forgetting the saved answer.
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<RsvpStatus | null>(null);
  const [error, setError] = useState("");
  const [fallback, setFallback] = useState(false);
  const entry = useRef<HTMLButtonElement>(null);
  const cardButton = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    if (response === null) setClosed(data.sessionId, true);
    setOpen(false);
    // Back to the card, so a keyboard user is not left on nothing.
    requestAnimationFrame(() => cardButton.current?.focus());
  }, [response, data.sessionId]);

  useEffect(() => {
    if (!open) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = before; window.removeEventListener("keydown", onKey); };
  }, [open, close]);

  useEffect(() => { if (open && stage === "cover") entry.current?.focus(); }, [open, stage]);

  async function answer(status: RsvpStatus) {
    setBusy(status); setError("");
    try {
      if (save) await save(status);
      else await praWamRequest(praWamApi.invitation, { method: "POST", json: { sessionId: data.sessionId, status } });
      setResponse(status); setEditing(false);
    } catch (problem) { setError(errorText(problem)); }
    setBusy(null);
  }

  const heading = `${data.department} × BOD`;
  const span = timeSpan(data.startsAt, data.endsAt);

  return <>
    <button ref={cardButton} type="button" className={s.card} onClick={() => { setClosed(data.sessionId, false); setStage("invite"); setOpen(true); }} aria-haspopup="dialog">
      <span className={s.cardSeal} aria-hidden><Mark className={s.cardMark} /></span>
      <span className={s.cardText}>
        <span className={s.cardLabel}>Undanganmu · {INVITE_EVENT}</span>
        <span className={s.cardTitle}>{heading}</span>
        <span className={s.cardMeta}>{new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Jakarta" }).format(new Date(data.startsAt))} · {span}</span>
      </span>
      <span className={`${s.chip} ${response === "hadir" ? s.chipYes : response === "izin" ? s.chipNo : s.chipOpen}`}>{response ? ANSWER_LABEL[response] : "Belum dijawab"}</span>
      <ChevronRight className={s.cardArrow} aria-hidden />
    </button>

    {open && <div className={s.overlay} role="dialog" aria-modal="true" aria-label={`Undangan ${INVITE_EVENT}`}>
      <div className={s.screen} data-stage={stage}>
        <button type="button" className={s.close} onClick={close} aria-label="Tutup undangan"><X aria-hidden /></button>

        {stage === "cover" ? <div className={`${s.layer} ${s.cover}`}>
          <div className={s.haze} aria-hidden />
          <div className={s.coverBody}>
            <p className={s.kicker}>WERKUDARA GROUP</p>
            <h2 className={s.coverTitle}>Sebuah Undangan<br />Untuk Anda</h2>
            <p className={s.coverName}>{data.person}</p>
            <button ref={entry} type="button" className={s.sealButton} onClick={() => setStage("invite")} aria-label="Buka undangan">
              <Mark className={s.sealMark} />
            </button>
            <button type="button" className={s.tap} onClick={() => setStage("invite")}>KETUK UNTUK MEMBUKA</button>
          </div>
        </div> : <div className={`${s.layer} ${s.paper}`}>
          <div className={s.silhouette} aria-hidden>
            {data.silhouette && !fallback
              // eslint-disable-next-line @next/next/no-img-element -- a dark, masked figure; next/image's wrapper would break the mask
              ? <img className={s.silhouetteImg} src={data.silhouette} alt="" onError={() => setFallback(true)} />
              : <Shadow />}
          </div>
          <div className={s.veil} aria-hidden />

          <header className={s.brand}>
            <span className={s.brandSeal} aria-hidden><Mark className={s.brandMark} /></span>
            <p className={s.brandName}>WERKUDARA</p>
            <p className={s.brandEvent}>{INVITE_EVENT}</p>
          </header>

          <div className={s.body}>
            <p className={s.dear}>Dear,</p>
            <p className={s.person}>{data.person}</p>
            <p className={s.invited}>You are cordially invited to</p>
            <h2 className={s.title}>{heading}</h2>
            <p className={s.tagline}>{INVITE_TAGLINE}</p>
            <ul className={s.when}>
              <li><CalendarDays aria-hidden /><span><strong>{dateLong(data.startsAt)}</strong><span className={s.soft}> · Hari {data.dayNo}</span></span></li>
              <li><Clock aria-hidden /><span><strong>Sesi {data.sessionNo} · {span}</strong></span></li>
              {data.place && <li><MapPin aria-hidden /><span><strong>{data.place}</strong></span></li>}
            </ul>
            <div className={s.rule} aria-hidden />
            <p className={s.teaser}>&ldquo;{INVITE_TEASER}&rdquo;</p>
          </div>

          <footer className={s.foot}>
            {(response === null || editing) && <div className={s.pills}>
              <button type="button" className={s.pillMain} onClick={() => answer("hadir")} disabled={!!busy}>{busy === "hadir" ? "Menyimpan…" : "Konfirmasi Hadir"}</button>
              <button type="button" className={s.pillSide} onClick={() => answer("izin")} disabled={!!busy}>{busy === "izin" ? "Menyimpan…" : "Berhalangan"}</button>
            </div>}
            {!editing && response === "hadir" && <div className={s.done}>
              <p className={s.doneChip}>✓ Kehadiran Terkonfirmasi</p>
              <a className={s.link} href={calendarHref ?? praWamApi.invitationCalendar(data.sessionId)}><CalendarPlus aria-hidden />Simpan Kalender</a>
              <p className={s.face}><ScanFace aria-hidden />Saat tiba, absen pakai wajah di tablet.</p>
              <button type="button" className={s.linkQuiet} onClick={() => setEditing(true)}>Ubah jawaban</button>
            </div>}
            {!editing && response === "izin" && <div className={s.done}>
              <p className={s.declined}>Tercatat berhalangan hadir.</p>
              <button type="button" className={s.linkQuiet} onClick={() => setEditing(true)}>Ubah jawaban</button>
            </div>}
            <p className={s.error} role="status" aria-live="polite">{error}</p>
            <p className={s.address}>journey.werkudara.group/wam</p>
          </footer>
        </div>}
      </div>
    </div>}
  </>;
}
