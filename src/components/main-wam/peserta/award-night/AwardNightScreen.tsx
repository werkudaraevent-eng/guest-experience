"use client";

import { noteChange } from "@/lib/main-wam/changes";
import { useEffect, useRef, useState } from "react";
import { ScreenContent } from "@/components/main-wam/shell";
import { mainWamApi } from "@/lib/routes";
import { InvitationFilm } from "./InvitationFilm";
import css from "./award-night.module.css";

export type AwardNightProps = {
  fullName: string;
  /** "Kamis\n7 Jan", "18.00\nsampai 23.00", "Klub Bunga Hotel": from the published Award Night session. */
  day: string;
  time: string;
  place: string;
  /** The session's own dress code line (Detail sesi), or the theme. */
  dresscode: string;
  /** Detail sesi of Award Night, when it is published. */
  sessionHref: string | null;
  /** The menu Dresscode dan bawaan, at its Award Night part. */
  dresscodeHref: string;
  /** "NO. 014 / 060" once the invitation was sent to this person. */
  serial: string | null;
  /** Already opened once: no envelope again. */
  opened: boolean;
  /** The opening video (Admin WAM 2026 → Kiriman spesial); null: the envelope opens onto the invitation as before. */
  video?: string | null;
  /** "Kamis, 7 Januari 2027, 18.00 WIB", under the film. */
  dateLine: string;
  /** It is the day itself: the wording may say "malam ini". */
  tonight: boolean;
  /** Dev preview: nothing is sent. */
  preview?: boolean;
};

const OPEN_MS = 3200;

/**
 * Undangan Award Night (locked design, FigCraft 24 Award Night U02 to U04, 23 Dec 2026): the envelope with the
 * Werkudara seal, then the invitation in the KV Shaping Tomorrow and Wastra Couture theme. Everyone attends,
 * so there is no RSVP: it ends with "Sampai jumpa malam ini." and the session's detail. Opening it tells the
 * server (its Beranda card goes) and plays the opening once (none under reduced motion).
 * With a video (owner, 30 Dec 2026) the envelope gives way to InvitationFilm, then the invitation, which can play it again.
 */
export function AwardNightScreen(props: AwardNightProps) {
  const { fullName, day, time, place, dresscode, sessionHref, dresscodeHref, serial, preview, video, dateLine, tonight } = props;
  const [phase, setPhase] = useState<"amplop" | "buka" | "film" | "undangan">(props.opened ? "undangan" : "amplop");
  const [played, setPlayed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const film = useRef<HTMLVideoElement | null>(null);
  const [broken, setBroken] = useState(false);
  const [muted, setMuted] = useState(false);
  const title = useRef<HTMLHeadingElement | null>(null);
  const hasFilm = Boolean(video) && !broken;

  /** Inside the tap itself: that is what lets a phone play sound. Refused with sound, it plays silent; refused again, the invitation. */
  function playFilm() {
    const player = film.current;
    if (!player) { setPhase("undangan"); return; }
    setPhase("film");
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
    // The invitation is drawn after this: its heading takes the focus the film had.
    setTimeout(() => title.current?.focus({ preventScroll: true }), 0);
  }

  function open() {
    if (phase !== "amplop") return;
    if (!preview) {
      noteChange("POST");
      void fetch(mainWamApi.specialOpened, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "undangan" }) }).then(() => noteChange("POST"), () => undefined);
    }
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (hasFilm && !reduce) { playFilm(); return; }
    setPlayed(true);
    if (reduce) { setPhase("undangan"); return; }
    setPhase("buka");
    timer.current = setTimeout(() => setPhase("undangan"), OPEN_MS);
  }

  return <ScreenContent>
    <section className={`${css.stage} ${phase === "buka" ? css.opening : ""}`} aria-label="Undangan Awarding Night">
      {(phase === "buka" || phase === "undangan") && <article className={`${css.card} ${played ? css.rising : ""}`}>
        <div className={`${css.band} ${css.bandTop}`} aria-hidden />
        <img className={css.wordmark} src="/wam/kv/wordmark-shaping-tomorrow.webp" width={1200} height={373} alt="Werkudara Annual Meeting 2026, Shaping Tomorrow" />
        <div className={css.door} aria-hidden><span className={css.light} /><img src="/wam/kv/pintu-runway.webp" width={1014} height={716} alt="" /></div>
        <p className={`${css.kick} ${css.center} ${css.kickLine}`}>KHUSUS UNTUKMU</p>
        <h1 ref={title} tabIndex={-1} className={css.title}>Undangan Awarding Night</h1>
        <p className={css.to}>Dengan hormat, kami mengundang</p>
        <p className={css.name}>{fullName}</p>
        <p className={css.msg}>Setahun penuh kamu bekerja keras.<br />{tonight ? "Malam ini" : "Di Awarding Night,"} panggungnya milikmu.</p>
        <dl className={css.facts}>
          <div><dt>HARI</dt><dd>{lines(day)}</dd></div>
          <div><dt>JAM</dt><dd>{lines(time)}</dd></div>
          <div><dt>TEMPAT</dt><dd>{place || "Diumumkan panitia"}</dd></div>
        </dl>
        <div className={css.dress}>
          <img src="/wam/dresscode/award-hero.webp" width={1000} height={869} loading="lazy" alt="Contoh busana Wastra Couture: batik, tenun, dan songket bergaya runway" />
          <div className={css.dressText}>
            <span className={css.kick}>DRESS CODE</span>
            <p className={css.dressName}>Wastra Couture</p>
            <p className={css.dressBody}>{dresscode || "Batik, tenun, lurik, atau songket jadi pusat penampilanmu, bergaya runway."}</p>
            <a className={css.dressLink} href={dresscodeHref}>Lihat contoh gaya ›</a>
          </div>
        </div>
        <p className={css.see}>{tonight ? "Sampai jumpa malam ini." : "Sampai jumpa di Awarding Night."}</p>
        {sessionHref && <a className={css.detailBtn} href={sessionHref}>Lihat detail acara</a>}
        {hasFilm && <button type="button" className={css.replayBtn} onClick={playFilm}>Putar video undangan</button>}
        {serial && <p className={css.serial}>{serial}</p>}
        <div className={`${css.band} ${css.bandBottom}`} aria-hidden />
      </article>}
      {phase !== "undangan" && <div className={css.envelope}>
        <div className={css.flap} aria-hidden />
        <div className={css.flapLine} aria-hidden />
        <button type="button" className={css.seal} onClick={open} aria-label="Buka amplop undangan">
          <img src="/wam/kv/pegasus-putih.webp" width={419} height={477} alt="" />
        </button>
        <div className={css.envText}>
          <span className={css.kick}>UNDANGAN AWARDING NIGHT</span>
          <h1 className={css.envTo}>Kepada {fullName}</h1>
          <p className={css.envLead}>{tonight ? "Ada yang menunggumu malam ini." : "Ada yang menunggumu di dalam."}</p>
          <button type="button" className={css.openBtn} onClick={open} disabled={phase === "buka"}>Buka undangan</button>
          <span className={css.hint}>atau ketuk segelnya</span>
        </div>
      </div>}
    </section>
    {video && !broken && <InvitationFilm src={video} on={phase === "film"} videoRef={film} muted={muted} onMuted={setMuted} eager={phase === "amplop" || phase === "film"}
      onBroken={() => { setBroken(true); setPhase(current => (current === "film" ? "undangan" : current)); }} onDone={endFilm}
      closing={{ fullName, dateLine, place, dresscodeHref }} />}
  </ScreenContent>;
}

/** "Kamis\n7 Jan" as two lines. */
function lines(text: string) {
  const parts = text.split("\n");
  return parts.map((part, index) => <span key={index}>{part}{index < parts.length - 1 && <br />}</span>);
}
