"use client";

import { useEffect, useRef, useState } from "react";
import { TV_VIDEO_MOST_MS, TV_VIDEO_START_MS, type TvSongPlay } from "@/lib/pra-wam/tv";
import { TvLoader } from "@/components/tv/TvTemplates";
import tv from "@/components/tv/tv.module.css";
import { LyricsStage } from "./LyricsStage";
import { useLyricClock } from "./useLyricClock";

/**
 * A "lirik" row on a TV board (Lirik lagu, 10 Dec 2026): the song's audio with its lyrics in step, on the player's own
 * stage. Like a video file it stays until the song ends (then the board goes on), is passed over when it cannot start in
 * time or its audio fails, and plays alone in a loop. Sound: tried with it first when the row may sound here; a browser
 * that refuses gets it silent (the lyrics still run with the audio's clock), and one press on the TV turns the sound on.
 * The board's pages carry the Wishing Corner's fonts (wishFonts), which the stage uses.
 */
export function LyricSlide({ song, title, loop, sound = false, onEnd }: { song: TvSongPlay; title: string; loop: boolean; sound?: boolean; onEnd: () => void }) {
  const audio = useRef<HTMLAudioElement>(null);
  const end = useRef(onEnd);
  const started = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [silenced, setSilenced] = useState(false);
  const { state } = useLyricClock(audio, song.lines);
  useEffect(() => { end.current = onEnd; }, [onEnd]);

  // Not started in time: passed over; or, alone in the playlist, said on the waiting screen (and still tried). Never longer than a long video.
  useEffect(() => {
    const late = window.setTimeout(() => { if (started.current) return; if (loop) setStuck(true); else end.current(); }, TV_VIDEO_START_MS);
    const most = loop ? 0 : window.setTimeout(() => end.current(), TV_VIDEO_MOST_MS);
    return () => { window.clearTimeout(late); window.clearTimeout(most); };
  }, [song.audio, loop]);

  // The same as a video file: muted by hand when it must be, told to play until it does, silent when sound is refused.
  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    let quiet = !sound, tries = 0;
    const hush = (on: boolean) => { element.muted = on; element.defaultMuted = on; if (on) element.setAttribute("muted", ""); else element.removeAttribute("muted"); };
    hush(quiet);
    const ask = () => { try { return element.play() as Promise<void> | undefined; } catch { return undefined; } };
    const silence = () => { if (quiet) return; quiet = true; hush(true); setSilenced(true); };
    const start = () => {
      if (!element.paused) return;
      if (tries > 0) silence();
      tries += 1;
      ask()?.catch?.(() => { if (quiet) return; silence(); ask()?.catch?.(() => undefined); });
    };
    start();
    const again = window.setInterval(start, 3_000);
    const unlock = () => { if (!sound || !quiet) return; quiet = false; hush(false); setSilenced(false); };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => { window.clearInterval(again); window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); element.pause?.(); };
  }, [song.audio, sound]);

  return <section className={tv.slide} data-playing={playing} aria-label={`Lirik lagu: ${title}`}>
    <audio ref={audio} src={song.audio} autoPlay muted={!sound} loop={loop} preload="auto"
      onPlaying={() => { started.current = true; setPlaying(true); setStuck(false); }}
      onEnded={() => end.current()} onError={() => { if (loop) setStuck(true); else end.current(); }} />
    <LyricsStage lines={song.lines} state={state} title={title} artist={song.artist} live={false} />
    {!playing && <TvLoader note={stuck ? "TV ini belum bisa memulai lagu sendiri" : "Menyiapkan lagu"} />}
    {playing && silenced && <p className={tv.soundHint} role="note">Suara belum menyala. Tekan OK di remote atau klik layar sekali.</p>}
  </section>;
}
