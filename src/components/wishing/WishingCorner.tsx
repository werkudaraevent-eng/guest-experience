"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Camera, Check, ImageIcon, ImagePlus, LoaderCircle, PencilLine, Send, X } from "lucide-react";
import { errorMessage } from "@/components/admin/shared/api";
import {
  answered, capWords, emptyFeedback, FEEDBACK_FACES, FEEDBACK_NOTE_MOST, feedbackOpen, feedbackScales, WISH_MESSAGE_MOST, WISH_NAME_MOST, wordCount, wordsProblem,
  type AlbumNames, type Feedback,
} from "@/lib/up/album";
import { GoldMark, GoldRule, NightSky, Sparkle } from "./Ornament";
import { pickPhoto, type Picked, type Wish, type WishSource } from "./source";
import css from "./wishing.module.css";

/** The words under every screen, from the key visual. */
export const WISH_STEPS = ["Reflect", "Wish", "Offer", "Believe", "Shine"];

/** The album's words at the top of the phone and the wall. */
export type WishHeading = { title: string; tagline: string };
export const CTL_HEADING: WishHeading = { title: "A Thousand Wishes", tagline: "One Christmas, One Light" };

/**
 * Wishing Corner on the phone (10 Dec 2026, after the Christmas brief and its key visual "A Thousand Wishes"): scan the QR,
 * add a photo of the moment (optional), write a wish and a name or team, send. The wish lights up on the Wishing Wall at
 * once. No sign-in. `names`: whether the sender chooses to show their name, or the album decides. `words`: the album's word
 * limit (e.g. 3); the box stops taking words past it and counts words instead of characters.
 */
export function WishingCorner({ source, heading = CTL_HEADING, names = "choice", words = null, feedback: asks = false }: { source: WishSource; heading?: WishHeading; names?: AlbumNames; words?: number | null; feedback?: boolean }) {
  const [feedback, setFeedback] = useState<Feedback>(emptyFeedback);
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [showName, setShowName] = useState(true);
  // "checking": asking whether this phone already sent a wish (then it shows its newest, to change or to write another; more than one is fine since 11 Dec 2026).
  const [state, setState] = useState<"checking" | "idle" | "reading" | "sending" | "sent">("checking");
  const [editing, setEditing] = useState(false);
  const [problem, setProblem] = useState("");
  const [sent, setSent] = useState<Wish | null>(null);
  const [lit, setLit] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const messageId = useId(), nameId = useId(), problemId = useId();

  // How many wishes are already on the wall: none yet asks for the first light, otherwise says how many are lit.
  useEffect(() => source.watch((_, total) => setLit(total)), [source]);
  // One wish per phone (10 Dec 2026): a phone that already sent sees its wish, and may change it.
  useEffect(() => {
    let live = true;
    source.mine().then(own => { if (!live) return; if (own) { setSent(own); setState("sent"); } else setState("idle"); }).catch(() => { if (live) setState("idle"); });
    return () => { live = false; };
  }, [source]);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setState("reading"); setProblem("");
    try { setPhoto(await pickPhoto(file)); } catch (cause) { setProblem(cause instanceof Error ? cause.message : "Foto belum bisa dibuka. Coba foto lain."); } finally { setState("idle"); }
  };
  // The name is optional (10 Dec 2026): without one, the wish shows with no name.
  const shows = !!name.trim() && (names === "always" || (names === "choice" && showName));
  const send = async () => {
    if (!message.trim()) { setProblem("Tulis harapanmu dulu."); return; }
    const tooLong = wordsProblem(message, words);
    if (tooLong) { setProblem(tooLong); return; }
    setState("sending"); setProblem("");
    const words_ = { message: message.trim(), name: name.trim(), showName: shows };
    try {
      if (editing) setSent(await source.change(words_));
      else {
        await source.send({ ...words_, photo, ...(asks && answered(feedback) ? { feedback } : {}) });
        setSent({ id: "sent", ...words_, photo: photo?.preview ?? null, at: Date.now() });
      }
      setState("sent");
    } catch (cause) {
      // Sent already from this phone (another tab, an earlier visit): show that one, to change.
      const own = await source.mine().catch(() => null);
      if (!editing && own) { setSent(own); setState("sent"); return; }
      setProblem(`Belum terkirim: ${errorMessage(cause).replace(/\.$/, "")}. Coba lagi.`);
      setState("idle");
    }
  };
  /** Opens this phone's wish to change: its words and name back in the boxes; the photo stays as sent. */
  const change = () => {
    if (!sent) return;
    // A wish sent without a name had no name to show: adding one now shows it unless switched off.
    setMessage(sent.message); setName(sent.name); setShowName(sent.name ? sent.showName !== false : true);
    setPhoto(null); setEditing(true); setProblem(""); setState("idle");
  };

  /** A fresh form for one more wish from this phone (11 Dec 2026); the name stays, the rest is cleared. */
  const another = () => {
    setMessage(""); setPhoto(null); setFeedback(emptyFeedback()); setEditing(false); setProblem(""); setState("idle");
  };

  if (state === "sent" && sent) return <main className={css.phone}>
    <NightSky />
    <Header heading={heading} />
    <section className={css.done} aria-live="polite">
      <span className={css.doneMark}><Check size={26} aria-hidden /></span>
      <h2 className={css.doneTitle}>{editing ? "Harapanmu sudah diperbarui" : "Harapanmu sudah menyala"}</h2>
      <p className={css.doneText}>Lihat layar utama. Kartumu ada di Wishing Wall.</p>
      <Polaroid wish={sent} tilt={-2} />
      <button type="button" className={css.send} onClick={another}><Send size={18} aria-hidden />Tulis harapan lain</button>
      <button type="button" className={css.secondary} onClick={change}><PencilLine size={18} aria-hidden />Ubah harapan ini</button>
    </section>
    <Footer />
  </main>;

  if (state === "checking") return <main className={css.phone}>
    <NightSky />
    <Header heading={heading} />
    <p className={css.litLine} aria-live="polite"><LoaderCircle size={14} className={css.spin} aria-hidden /> Menyiapkan…</p>
  </main>;

  const busy = state === "reading" || state === "sending";
  return <main className={css.phone}>
    <NightSky />
    <Header heading={heading} />
    <p className={css.litLine} aria-live="polite">
      <Sparkle className={css.litStar} />
      {lit === null ? " " : lit === 0 ? "Belum ada harapan. Jadilah cahaya pertama malam ini." : `${lit} harapan sudah menyala di Wishing Wall`}
    </p>
    <form className={css.form} onSubmit={event => { event.preventDefault(); void send(); }} noValidate>
      {/* Compact (10 Dec 2026, the owner's ask): every field says whether it is needed, and the form fits one phone screen. */}
      <div className={css.field}>
        <span className={css.labelRow}><span className={css.label} id={`${messageId}-photo`}>Foto momen</span><Tag optional /></span>
        {editing
          ? <div className={css.photoRow}>
            {/* eslint-disable-next-line @next/next/no-img-element -- the photo this phone already sent */}
            {sent?.photo && <img src={sent.photo} alt="Foto yang sudah dikirim" className={css.photoThumb} />}
            <span className={css.photoReady}>{sent?.photo ? "Foto tetap seperti yang dikirim" : "Tanpa foto"}</span>
          </div>
          : photo
          ? <div className={css.photoRow}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a photo picked on this phone */}
            <img src={photo.preview} alt="Foto yang dipilih" className={css.photoThumb} />
            <span className={css.photoReady}>Foto siap dikirim</span>
            <button type="button" className={css.photoAction} onClick={() => fileRef.current?.click()} disabled={busy}><ImagePlus size={18} aria-hidden />Ganti</button>
            <button type="button" className={css.photoAction} onClick={() => setPhoto(null)} aria-label="Hapus foto"><X size={18} aria-hidden /></button>
          </div>
          : state === "reading"
          ? <div className={css.photoRow} aria-live="polite"><LoaderCircle size={20} className={css.spin} aria-hidden /><span className={css.photoReady}>Membuka foto…</span></div>
          // Two ways in (11 Dec 2026): the camera straight away, or a photo already on the phone.
          : <div className={css.pickPair} aria-describedby={`${messageId}-photo`}>
            <button type="button" className={css.pickOne} onClick={() => cameraRef.current?.click()} disabled={busy}>
              <Camera size={20} aria-hidden /><span>Kamera</span>
            </button>
            <button type="button" className={css.pickOne} onClick={() => fileRef.current?.click()} disabled={busy}>
              <ImageIcon size={20} aria-hidden /><span>Galeri</span>
            </button>
          </div>}
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={event => { void pick(event.target.files?.[0]); event.target.value = ""; }} />
        <input ref={fileRef} type="file" accept="image/*,.heic,.heif" hidden onChange={event => { void pick(event.target.files?.[0]); event.target.value = ""; }} />
      </div>

      <label className={css.field} htmlFor={messageId}>
        <span className={css.labelRow}><span className={css.label}>{words ? `Harapanmu dalam ${words} kata` : "Doa dan harapan Natal"}</span><Tag /></span>
        <textarea id={messageId} value={message} maxLength={WISH_MESSAGE_MOST} rows={words && words <= 5 ? 2 : 3} required aria-required="true"
          placeholder={words ? (words <= 3 ? "mis. Damai, sehat, bersama" : `Tulis harapanmu, paling banyak ${words} kata…`) : "Tulis doa, harapan, atau pesan Natalmu…"}
          onChange={event => setMessage(words ? capWords(event.target.value, words) : event.target.value)} aria-describedby={problem ? problemId : undefined} />
        <span className={css.count} aria-hidden>{words ? `${wordCount(message)}/${words} kata` : `${message.length}/${WISH_MESSAGE_MOST}`}</span>
      </label>
      <label className={css.field} htmlFor={nameId}>
        <span className={css.labelRow}><span className={css.label}>Nama / Tim</span><Tag optional /></span>
        <input id={nameId} value={name} maxLength={WISH_NAME_MOST} placeholder="mis. Rina · Finance (boleh kosong)" autoComplete="name"
          onChange={event => setName(event.target.value)} />
      </label>
      {!name.trim() ? null : names === "choice" ? <label className={css.toggle}>
        <input type="checkbox" role="switch" checked={showName} onChange={event => setShowName(event.target.checked)} />
        <span className={css.toggleTrack} aria-hidden><span /></span>
        <span className={css.toggleText}>
          <strong>Tampilkan nama di layar</strong>
          <span>{showName ? "Nama tampil di bawah harapan." : "Tanpa nama. Tetap dicatat untuk panitia."}</span>
        </span>
      </label> : names === "never" && <p className={css.fine}>Harapan tampil tanpa nama. Namamu hanya dicatat untuk panitia.</p>}

      {asks && !editing && <FeedbackQuestions value={feedback} onChange={setFeedback} />}

      {problem && <p id={problemId} className={css.problem} role="alert">{problem}</p>}
      <button type="submit" className={css.send} disabled={busy}>
        {state === "sending" ? <LoaderCircle size={20} className={css.spin} aria-hidden /> : <Send size={20} aria-hidden />}
        {state === "sending" ? (editing ? "Menyimpan…" : "Mengirim…") : editing ? "Simpan perubahan" : "Kirim Harapan"}
      </button>
      {editing
        ? <button type="button" className={css.textLink} onClick={() => { setProblem(""); setState("sent"); }} disabled={busy}>Batal, biarkan seperti semula</button>
        : <p className={css.fine}>Boleh kirim lebih dari satu harapan. Tampil di layar utama dan disimpan sebagai dokumentasi.</p>}
    </form>
    <Footer />
  </main>;
}

/** Whether a field is needed: "Wajib" (filled) or "Opsional" (outlined), in words, not by colour or an asterisk alone. */
function Tag({ optional = false }: { optional?: boolean }) {
  return <span className={optional ? css.tagOptional : css.tagRequired}>{optional ? "Opsional" : "Wajib"}</span>;
}

function Header({ heading }: { heading: WishHeading }) {
  return <header className={css.phoneHead}>
    <GoldMark className={css.phoneMark} />
    <p className={css.brand}>Werkudara Group</p>
    <h1 className={css.phoneTitle}>{heading.title}</h1>
    {heading.tagline && <p className={css.script}>{heading.tagline}</p>}
    <GoldRule />
  </header>;
}

export function Footer({ className }: { className?: string }) {
  return <footer className={`${css.steps} ${className ?? ""}`}>
    {WISH_STEPS.map((word, index) => <span key={word}>{index > 0 && <i aria-hidden>·</i>}{word}</span>)}
  </footer>;
}

/** A wish's length in four steps; the wall sets its size from this, so every wish fits its card whole. */
export function lengthOf(message: string): "xs" | "s" | "m" | "l" {
  const long = message.length;
  return long <= 25 ? "xs" : long <= 60 ? "s" : long <= 100 ? "m" : "l";
}

/**
 * One wish as the Wishing Wall shows it: a polaroid when it has a photo, a framed card of light (a gold double frame and an
 * opening quote) when it has none. The name only when the sender chose to show it. With `fit` (the wall) the card has a set size and the type is sized from the card (container units) by the wish's length: never cut.
 */
export function Polaroid({ wish, tilt = 0, fresh = false, fit = false }: { wish: Wish; tilt?: number; fresh?: boolean; fit?: boolean }) {
  const kind = [css.polaroid, wish.photo ? css.photoCard : css.noteCard, fit ? css.fitCard : ""].filter(Boolean).join(" ");
  return <figure className={kind} style={{ ["--tilt" as string]: `${tilt}deg` }} data-fresh={fresh || undefined} data-long={lengthOf(wish.message)}>
    {wish.photo
      // eslint-disable-next-line @next/next/no-img-element -- a wish's photo
      ? <img className={css.polaroidPhoto} src={wish.photo} alt="" />
      : <span className={css.noteQuote} aria-hidden>&ldquo;</span>}
    <figcaption className={css.polaroidText}>
      {wish.message && <span className={css.wishMessage}>{wish.message}</span>}
      {wish.showName !== false && wish.name && <span className={css.wishName}>{wish.name}</span>}
    </figcaption>
  </figure>;
}

/**
 * The panitia's questions under the wish (11 Dec 2026): three answered with a face from sad to delighted (one tap; again to
 * clear), two in a few words. All optional; seen only by the panitia.
 */
function FeedbackQuestions({ value, onChange }: { value: Feedback; onChange: (next: Feedback) => void }) {
  return <fieldset className={css.feedback}>
    <legend className={css.labelRow}><span className={css.label}>Feedback kegiatan</span><Tag optional /></legend>
    <p className={css.feedbackLead}>Hanya dibaca panitia, tidak tampil di layar.</p>
    {feedbackScales.map(({ key, question, labels }) => <div key={key} className={css.scale} role="radiogroup" aria-label={question}>
      <p className={css.question}>{question}</p>
      <div className={css.faces}>
        {FEEDBACK_FACES.map((face, index) => {
          const score = index + 1, on = value[key] === score;
          return <button key={score} type="button" role="radio" aria-checked={on} aria-label={`${score}, ${labels[index]}`} className={css.face} data-on={on || undefined}
            onClick={() => onChange({ ...value, [key]: on ? null : score })}>
            <span className={css.faceIcon} aria-hidden>{face}</span>
            <span className={css.faceScore} aria-hidden>{score}</span>
          </button>;
        })}
      </div>
      <p className={css.faceLabel} aria-hidden>{value[key] ? labels[value[key]! - 1] : "\u00a0"}</p>
    </div>)}
    {feedbackOpen.map(({ key, question }) => <label key={key} className={css.field}>
      <span className={css.question}>{question}</span>
      <textarea rows={2} maxLength={FEEDBACK_NOTE_MOST} value={value[key]} placeholder="Tulis singkat…" onChange={event => onChange({ ...value, [key]: event.target.value })} />
    </label>)}
  </fieldset>;
}
