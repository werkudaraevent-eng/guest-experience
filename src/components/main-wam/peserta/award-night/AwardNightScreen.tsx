"use client";

import { noteChange } from "@/lib/main-wam/changes";
import { ChevronLeft, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ShellChrome } from "@/components/main-wam/shell";
import { hasTrail } from "@/components/main-wam/shell/trail";
import { mainWamApi } from "@/lib/routes";
import { Closing, InvitationFilm } from "./InvitationFilm";
import { filmSerif } from "./font";
import { longName } from "./name";
import css from "./film.module.css";

export type AwardNightProps = {
  fullName: string;
  /** "Kamis, 7 Januari 2027, 18.00 WIB", from the published Awarding Night session. */
  dateLine: string;
  place: string;
  /** Detail sesi of Awarding Night, when it is published. */
  sessionHref: string | null;
  /** The menu Dresscode dan bawaan, at its Awarding Night part. */
  dresscodeHref: string;
  /** Beranda, when it was opened from outside the app (a notification). */
  homeHref: string;
  /** Already opened once: straight to the invitation. */
  opened: boolean;
  /** The film (Admin WAM 2026 → Kiriman spesial); null: Buka undangan leads to the invitation itself. */
  video?: string | null;
  /** Dev preview: nothing is sent. */
  preview?: boolean;
};

/**
 * Undangan Awarding Night (owner, 30 Dec 2026: "tidak usah lagi yang lama"; it replaces the envelope and the KV card
 * of 23 Dec): one look from start to end, the film's night cloth. The person's name with Buka undangan (phones only
 * play sound from a tap), the film, then its last picture with the invitation written on it, which stays. It fills the
 * phone without the app's title bar or menu (owner, same day: "tanpa title bar"); ‹ in the corner leads back. Everyone attends, so there is no RSVP. Opening it tells the server (its Beranda card goes).
 */
export function AwardNightScreen({ fullName, dateLine, place, sessionHref, dresscodeHref, homeHref, opened, video, preview }: AwardNightProps) {
  const [phase, setPhase] = useState<"pembuka" | "film" | "undangan">(opened ? "undangan" : "pembuka");
  const router = useRouter();
  const film = useRef<HTMLVideoElement | null>(null);
  const stage = useRef<HTMLElement | null>(null);
  const [broken, setBroken] = useState(false);
  const [muted, setMuted] = useState(false);
  /** The lines come in one after another only when nothing has shown them yet. */
  const [arriving, setArriving] = useState(false);
  const hasFilm = Boolean(video) && !broken;
  const seen = useRef(phase);
  useEffect(() => {
    if (seen.current !== phase && phase === "undangan") stage.current?.focus({ preventScroll: true });
    seen.current = phase;
  }, [phase]);

  /** Inside the tap itself: that is what lets a phone play sound. Refused with sound, it plays silent; refused again, the invitation. */
  function playFilm() {
    const player = film.current;
    if (!player) { setPhase("undangan"); return; }
    setPhase("film");
    setArriving(false);
    setMuted(false);
    player.muted = false;
    player.currentTime = 0;
    void player.play()?.catch((cause: unknown) => {
      if ((cause as { name?: string } | null)?.name !== "NotAllowedError") return;
      setMuted(true);
      player.muted = true;
      void player.play()?.catch(() => endFilm());
    });
  }

  function endFilm() {
    film.current?.pause();
    setPhase(current => (current === "film" ? "undangan" : current));
  }

  function open() {
    if (!preview) {
      noteChange("POST");
      void fetch(mainWamApi.specialOpened, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "undangan" }) }).then(() => noteChange("POST"), () => undefined);
    }
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (hasFilm && !reduce) { playFilm(); return; }
    setArriving(true);
    setPhase("undangan");
  }

  const closing = { fullName, dateLine, place, dresscodeHref, sessionHref };
  return <>
    <ShellChrome hideTopBar hideNav />
    <section ref={stage} tabIndex={-1} className={`${css.stage} ${filmSerif.variable}`} data-phase={phase} data-arriving={arriving || undefined} aria-label="Undangan Awarding Night">
      <div className={css.frame}>
        <div className={css.still} aria-hidden />
        {phase === "pembuka" && <div className={css.cover}>
          <img className={css.coverIcon} src="/wam/kv/pegasus-putih.webp" width={419} height={477} alt="Werkudara" />
          <p className={css.coverFor}>Untukmu</p>
          <h1 className={css.name} data-long={longName(fullName)}>{fullName}</h1>
          <button type="button" className={css.primary} onClick={open}>Buka undangan</button>
        </div>}
        {phase === "undangan" && <Closing {...closing} />}
      </div>
      <div className={css.bar}>
        <Link className={css.round} href={homeHref} aria-label="Kembali" onClick={event => { if (hasTrail()) { event.preventDefault(); router.back(); } }}><ChevronLeft aria-hidden /></Link>
        {phase === "undangan" && hasFilm && <button type="button" className={css.skip} onClick={playFilm}><RotateCcw aria-hidden />Putar lagi</button>}
      </div>
    </section>
    {video && !broken && <InvitationFilm src={video} on={phase === "film"} videoRef={film} muted={muted} onMuted={setMuted} eager={phase !== "undangan"}
      onBroken={() => { setBroken(true); endFilm(); }} onDone={endFilm} closing={closing} />}
  </>;
}
