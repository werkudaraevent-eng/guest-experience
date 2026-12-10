"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Camera, Check, ImagePlus, LoaderCircle, RefreshCw, Send, X } from "lucide-react";
import { errorMessage } from "@/components/admin/shared/api";
import { WISH_MESSAGE_MOST, WISH_NAME_MOST, type AlbumNames } from "@/lib/up/album";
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
 * once. No sign-in. `names`: whether the sender chooses to show their name, or the album decides.
 */
export function WishingCorner({ source, heading = CTL_HEADING, names = "choice" }: { source: WishSource; heading?: WishHeading; names?: AlbumNames }) {
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [showName, setShowName] = useState(true);
  const [state, setState] = useState<"idle" | "reading" | "sending" | "sent">("idle");
  const [problem, setProblem] = useState("");
  const [sent, setSent] = useState<Wish | null>(null);
  const [lit, setLit] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const messageId = useId(), nameId = useId(), problemId = useId();

  // How many wishes are already on the wall: none yet asks for the first light, otherwise says how many are lit.
  useEffect(() => source.watch((_, total) => setLit(total)), [source]);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setState("reading"); setProblem("");
    try { setPhoto(await pickPhoto(file)); } catch (cause) { setProblem(cause instanceof Error ? cause.message : "Foto belum bisa dibuka. Coba foto lain."); } finally { setState("idle"); }
  };
  const shows = names === "always" || (names === "choice" && showName);
  const send = async () => {
    if (!message.trim()) { setProblem("Tulis harapanmu dulu."); return; }
    if (!name.trim()) { setProblem("Isi nama atau tim."); return; }
    setState("sending"); setProblem("");
    try {
      await source.send({ message: message.trim(), name: name.trim(), showName: shows, photo });
      setSent({ id: "sent", name: name.trim(), message: message.trim(), photo: photo?.preview ?? null, at: Date.now(), showName: shows });
      setState("sent");
    } catch (cause) {
      setProblem(`Belum terkirim: ${errorMessage(cause).replace(/\.$/, "")}. Coba lagi.`);
      setState("idle");
    }
  };
  const again = () => { setPhoto(null); setMessage(""); setSent(null); setState("idle"); };

  if (state === "sent" && sent) return <main className={css.phone}>
    <NightSky />
    <Header heading={heading} />
    <section className={css.done} aria-live="polite">
      <span className={css.doneMark}><Check size={26} aria-hidden /></span>
      <h2 className={css.doneTitle}>Harapanmu sudah menyala</h2>
      <p className={css.doneText}>Lihat layar utama. Kartumu baru saja muncul di Wishing Wall.</p>
      <Polaroid wish={sent} tilt={-2} />
      <button type="button" className={css.secondary} onClick={again}><RefreshCw size={18} aria-hidden />Kirim harapan lain</button>
    </section>
    <Footer />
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
      <div className={css.photoSlot}>
        {photo
          ? <figure className={css.photoFrame}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a photo picked on this phone */}
            <img src={photo.preview} alt="Foto yang dipilih" />
            <button type="button" className={css.photoRemove} onClick={() => setPhoto(null)} aria-label="Hapus foto"><X size={18} aria-hidden /></button>
          </figure>
          : <button type="button" className={css.photoPick} onClick={() => fileRef.current?.click()} disabled={busy}>
            <span className={css.pickRing}>{state === "reading" ? <LoaderCircle size={26} className={css.spin} aria-hidden /> : <Camera size={26} aria-hidden />}</span>
            <strong>{state === "reading" ? "Membuka foto…" : "Tambahkan foto momenmu"}</strong>
            <span>Ambil atau pilih foto. Boleh dilewati.</span>
          </button>}
        {photo && <button type="button" className={css.photoChange} onClick={() => fileRef.current?.click()} disabled={busy}><ImagePlus size={18} aria-hidden />Ganti foto</button>}
        <input ref={fileRef} type="file" accept="image/*,.heic,.heif" hidden onChange={event => { void pick(event.target.files?.[0]); event.target.value = ""; }} />
      </div>

      <label className={css.field} htmlFor={messageId}>
        <span className={css.label}>Doa dan harapan Natal</span>
        <textarea id={messageId} value={message} maxLength={WISH_MESSAGE_MOST} rows={4} placeholder="Tulis doa, harapan, atau pesan Natalmu…"
          onChange={event => setMessage(event.target.value)} aria-describedby={problem ? problemId : undefined} />
        <span className={css.count} aria-hidden>{message.length}/{WISH_MESSAGE_MOST}</span>
      </label>
      <label className={css.field} htmlFor={nameId}>
        <span className={css.label}>Nama / Tim</span>
        <input id={nameId} value={name} maxLength={WISH_NAME_MOST} placeholder="mis. Rina · Finance" autoComplete="name"
          onChange={event => setName(event.target.value)} />
      </label>
      {names === "choice" ? <label className={css.toggle}>
        <input type="checkbox" role="switch" checked={showName} onChange={event => setShowName(event.target.checked)} />
        <span className={css.toggleTrack} aria-hidden><span /></span>
        <span className={css.toggleText}>
          <strong>Tampilkan nama di layar</strong>
          <span>{showName ? "Nama atau timmu tampil di bawah harapan." : "Harapan tampil tanpa nama. Namamu tetap dicatat untuk panitia."}</span>
        </span>
      </label> : names === "never" && <p className={css.fine}>Harapan tampil tanpa nama. Namamu hanya dicatat untuk panitia.</p>}

      {problem && <p id={problemId} className={css.problem} role="alert">{problem}</p>}
      <button type="submit" className={css.send} disabled={busy}>
        {state === "sending" ? <LoaderCircle size={20} className={css.spin} aria-hidden /> : <Send size={20} aria-hidden />}
        {state === "sending" ? "Mengirim…" : "Kirim Harapan"}
      </button>
      <p className={css.fine}>Foto dan harapanmu tampil di layar utama acara dan disimpan sebagai dokumentasi.</p>
    </form>
    <Footer />
  </main>;
}

function Header({ heading }: { heading: WishHeading }) {
  return <header className={css.phoneHead}>
    <GoldMark className={css.phoneMark} />
    <p className={css.brand}>Werkudara Group</p>
    <h1 className={css.phoneTitle}>{heading.title}</h1>
    {heading.tagline && <p className={css.script}>{heading.tagline}</p>}
    <GoldRule />
    <p className={css.phoneLead}>Tulis harapan Natalmu dan sertakan foto momen bila ada. Harapanmu langsung menyala di layar utama.</p>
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
