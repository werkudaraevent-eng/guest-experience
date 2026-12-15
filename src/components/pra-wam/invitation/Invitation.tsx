"use client";

import { Armchair, ArrowLeft, CalendarDays, CalendarPlus, ChevronRight, Clock, MapPin, ScanFace, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { INVITE_EVENT, INVITE_TAGLINE, INVITE_TEASER, dateLong, timeSpan, type InvitationData, type RsvpStatus } from "@/lib/pra-wam/invitation";
import { seatNeighbors, seatPlace, seatRoleLabels, seatSpots, type SeatingData } from "@/lib/pra-wam/invitation-seating";
import { praWamApi } from "@/lib/routes";
import { errorText, praWamRequest } from "../api";
import { SeatMap } from "./SeatMap";
import s from "./invitation.module.css";

/*
 * Undangan ITAMxBOD 2026 (14 Des 2026). It opens full-screen over Beranda for everyone who has one and
 * has not answered yet: the cover first (the Werkudara mark in a gold seal, over the closed door of the ITAM key visual), a tap opens the invitation
 * with their name, department, day, session and place, and the person's tokoh as a dark silhouette.
 * "Konfirmasi Hadir" or "Berhalangan" saves at once; after "Hadir" the calendar file is offered and
 * check-in is said to be on the tablet (the face check-in that exists). Also after "Hadir", "Lihat Tempat Duduk
 * Saya" (once the panitia has seated the session) opens the seating plan of the meeting room with the person's
 * own chair lit (SeatMap), and who sits where. Closing it leaves a card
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

/** The seating plan the panitia set: the room with every chair (tap one to see who sits there), the person's own lit, who is beside them, and the full list. */
function SeatScreen({ data, seating, span, back, backRef }: { data: InvitationData; seating: SeatingData; span: string; back: () => void; backRef: RefObject<HTMLButtonElement | null> }) {
  const spots = seatSpots(seating.total);
  const [picked, setPicked] = useState<number | null>(seating.mine);
  const room = data.place || "pertemuan";
  const mine = seating.mine;
  const near = mine !== null ? seatNeighbors(spots, mine) : null;
  const neighbours = near ? [...near.beside.map(at => ({ at, tag: "Sebelah" })), ...(near.across !== null ? [{ at: near.across, tag: "Seberang" }] : [])].filter(item => seating.seats[item.at]) : [];
  const who = picked !== null ? seating.seats[picked] : null;
  const spot = picked !== null ? spots[picked] : undefined;
  const yours = picked !== null && picked === mine;
  const seated = seating.seats.flatMap((seat, at) => (seat ? [{ at, seat }] : []));

  return <div className={`${s.layer} ${s.seatLayer}`}>
    <header className={s.seatHead}>
      <p className={s.kicker}>DENAH DUDUK · {INVITE_EVENT}</p>
      <h2 className={s.seatTitle}>{data.department} × BOD</h2>
      <p className={s.seatMeta}>{dateLong(data.startsAt)} · Sesi {data.sessionNo} · {span}</p>
    </header>
    <div className={s.mapCard}><SeatMap total={seating.total} mine={mine} room={room} seats={seating.seats} picked={picked} onPick={setPicked} /></div>

    {neighbours.length > 0 && <div className={s.near}>
      <p className={s.nearTitle}>Di dekat Anda</p>
      <div className={s.nearRow}>
        {neighbours.map(item => <button key={item.at} type="button" className={`${s.nearChip} ${picked === item.at ? s.nearOn : ""}`} aria-pressed={picked === item.at} onClick={() => setPicked(item.at)}>
          <span className={s.nearTag}>{item.tag}</span>{seating.seats[item.at]!.name}
          {seating.seats[item.at]!.mbti && <span className={s.mbtiMini} aria-label={`MBTI ${seating.seats[item.at]!.mbti}`}>{seating.seats[item.at]!.mbti}</span>}
        </button>)}
      </div>
    </div>}

    <section className={s.seatCard} aria-live="polite">
      {picked !== null && spot ? <>
        <p className={s.seatLabel}>{yours ? "Kursi Anda" : `Kursi ${picked + 1} dari ${seating.total}`}</p>
        {yours ? <p className={s.seatNo}>Kursi {picked + 1}<span className={s.seatOf}> dari {seating.total}</span></p> : <>
          <p className={s.seatName}>{who?.name ?? "Kursi kosong"}</p>
          {who && <p className={s.seatDept}>{who.department}{who.role !== "peserta" && <span className={`${s.roleTag} ${s[`roleTag_${who.role}`]}`}>{seatRoleLabels[who.role]}</span>}{who.mbti && <span className={s.mbti} aria-label={`MBTI ${who.mbti}`}><span className={s.mbtiKey} aria-hidden>MBTI</span>{who.mbti}</span>}</p>}
        </>}
        <p className={s.seatPlace}>{seatPlace(spot)}</p>
        {!yours && who && (who.starters.length > 0 ? <div className={s.starters}>
          <p className={s.seatLabel}>Bahan obrolan</p>
          <dl>{who.starters.map(item => <div key={item.label} className={s.starter}><dt>{item.label}</dt><dd>{item.lines.join(", ")}</dd></div>)}</dl>
        </div> : <p className={s.seatNote}>Belum ada bahan obrolan dari kuesioner.</p>)}
      </> : <>
        <p className={s.seatLabel}>Kursi Anda</p>
        <p className={s.seatPlace}>Kursi Anda belum diatur panitia. Tanyakan ke panitia saat tiba.</p>
        <p className={s.seatNote}>Ketuk kursi di denah untuk melihat siapa yang duduk di sana.</p>
      </>}
      <ul className={s.legend}>
        <li><span className={`${s.dot} ${s.dotYou}`} aria-hidden />Kursi Anda</li>
        <li><span className={`${s.dot} ${s.dotBod}`} aria-hidden />BOD</li>
        <li><span className={`${s.dot} ${s.dotEo}`} aria-hidden />EO</li>
        <li><span className={`${s.dot} ${s.dotHod}`} aria-hidden />HOD</li>
        <li><span className={`${s.dot} ${s.dotSek}`} aria-hidden />Sekretaris (SEK)</li>
        <li><span className={`${s.dot} ${s.dotPeer}`} aria-hidden />Rekan sesi</li>
      </ul>
    </section>

    <details className={s.allSeats} open>
      <summary>Peserta sesi ini <b>{seated.length}</b></summary>
      {seated.some(({ seat }) => seat.mbti) && <p className={s.listNote}>Tipe MBTI dari data HR. Yang belum ada tidak ditampilkan.</p>}
      <ol className={s.seatList}>
        {seated.map(({ at, seat }) => <li key={at}><button type="button" className={`${s.seatRow} ${picked === at ? s.nearOn : ""}`} aria-pressed={picked === at} onClick={() => setPicked(at)}>
          <span className={s.seatRowNo}>{at + 1}</span>
          <span className={s.seatRowName}>{at === mine ? `${seat.name} (Anda)` : seat.name}</span>
          {seat.role !== "peserta" && <span className={`${s.roleTag} ${s[`roleTag_${seat.role}`]}`}>{seatRoleLabels[seat.role]}</span>}
          {seat.mbti && <span className={s.mbti} aria-label={`MBTI ${seat.mbti}`}>{seat.mbti}</span>}
        </button></li>)}
      </ol>
    </details>
    <button ref={backRef} type="button" className={`${s.pillSide} ${s.seatBack}`} onClick={back}><ArrowLeft aria-hidden />Kembali ke undangan</button>
  </div>;
}

/** `save` and `calendarHref` stand in for the real API only in the dev preview (no sign-in there). */
export function Invitation({ data, save, calendarHref, loadSeat }: { data: InvitationData; save?: (status: RsvpStatus) => Promise<void>; calendarHref?: string; loadSeat?: () => Promise<SeatingData> }) {
  const [response, setResponse] = useState<RsvpStatus | null>(data.response);
  // Open at first sight when not answered; closed once, it stays closed for this visit (sessionStorage).
  const [wanted, setOpen] = useState(data.response === null);
  const closedBefore = useSyncExternalStore(subscribeClosed, () => !!sessionStorage.getItem(closedKey(data.sessionId)), () => false);
  const open = wanted && !closedBefore;
  const [stage, setStage] = useState<"cover" | "invite" | "seat">("cover");
  const [seating, setSeating] = useState<SeatingData | null>(null);
  const [seatBusy, setSeatBusy] = useState(false);
  const [seatError, setSeatError] = useState("");
  // After an answer, "Ubah jawaban" brings the two buttons back without forgetting the saved answer.
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<RsvpStatus | null>(null);
  const [error, setError] = useState("");
  const [fallback, setFallback] = useState(false);
  const entry = useRef<HTMLButtonElement>(null);
  const cardButton = useRef<HTMLButtonElement>(null);
  const seatButton = useRef<HTMLButtonElement>(null);
  const seatBack = useRef<HTMLButtonElement>(null);

  const backToInvite = useCallback(() => {
    setStage("invite");
    requestAnimationFrame(() => seatButton.current?.focus());
  }, []);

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
    // Escape leaves the seating plan first, the invitation second.
    const onKey = (event: KeyboardEvent) => { if (event.key !== "Escape") return; if (stage === "seat") backToInvite(); else close(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = before; window.removeEventListener("keydown", onKey); };
  }, [open, close, stage, backToInvite]);

  useEffect(() => { if (open && stage === "cover") entry.current?.focus(); }, [open, stage]);
  useEffect(() => { if (open && stage === "seat") seatBack.current?.focus(); }, [open, stage]);

  async function answer(status: RsvpStatus) {
    setBusy(status); setError("");
    try {
      if (save) await save(status);
      else await praWamRequest(praWamApi.invitation, { method: "POST", json: { sessionId: data.sessionId, status } });
      setResponse(status); setEditing(false);
    } catch (problem) { setError(errorText(problem)); }
    setBusy(null);
  }

  async function showSeat() {
    // Fetched once: the chair does not change while the session's list does not.
    if (seating) { setStage("seat"); return; }
    setSeatBusy(true); setSeatError("");
    try {
      const next = loadSeat ? await loadSeat() : (await praWamRequest<SeatingData>(praWamApi.invitationSeat(data.sessionId))).data;
      setSeating(next); setStage("seat");
    } catch (problem) { setSeatError(errorText(problem)); }
    setSeatBusy(false);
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

        {stage === "seat" && seating ? <SeatScreen data={data} seating={seating} span={span} back={backToInvite} backRef={seatBack} /> : stage === "cover" ? <div className={`${s.layer} ${s.cover}`}>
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
              {data.seatsReady && <button ref={seatButton} type="button" className={s.pillMain} onClick={showSeat} disabled={seatBusy}><Armchair aria-hidden />{seatBusy ? "Mencari kursi…" : "Lihat Tempat Duduk Saya"}</button>}
              <a className={s.link} href={calendarHref ?? praWamApi.invitationCalendar(data.sessionId)}><CalendarPlus aria-hidden />Simpan Kalender</a>
              <p className={s.face}><ScanFace aria-hidden />Saat tiba, absen pakai wajah di tablet.</p>
              <button type="button" className={s.linkQuiet} onClick={() => setEditing(true)}>Ubah jawaban</button>
            </div>}
            {!editing && response === "izin" && <div className={s.done}>
              <p className={s.declined}>Tercatat berhalangan hadir.</p>
              <button type="button" className={s.linkQuiet} onClick={() => setEditing(true)}>Ubah jawaban</button>
            </div>}
            <p className={s.error} role="status" aria-live="polite">{error || seatError}</p>
            <p className={s.address}>journey.werkudara.group/wam</p>
          </footer>
        </div>}
      </div>
    </div>}
  </>;
}
