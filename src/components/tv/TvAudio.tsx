"use client";

import { useEffect, useRef, useState } from "react";
import css from "./tv.module.css";

/**
 * The sound of a picture, played while that picture shows (no controls, nothing drawn). A browser may
 * refuse sound nobody asked for by hand: the picture then stays as it is, and a small note says how to
 * turn the sound on (one press on the TV), the same as for a video with sound. It stops with the
 * picture; alone in the playlist it starts over when it ends.
 */
export function SlideAudio({ src, loop }: { src: string; loop: boolean }) {
  const player = useRef<HTMLAudioElement>(null);
  const [refused, setRefused] = useState(false);

  useEffect(() => {
    const element = player.current;
    if (!element) return;
    let blocked = false;
    // An old TV browser's play() gives nothing back (no promise): it is then taken to have started.
    const ask = () => { try { return element.play() as Promise<void> | undefined; } catch { return undefined; } };
    const start = () => ask()?.catch?.(() => { blocked = true; setRefused(true); });
    start();
    const unlock = () => { if (!blocked) return; blocked = false; setRefused(false); start(); };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); try { element.pause(); } catch { /* a player that is gone */ } };
  }, [src]);

  return <>
    <audio ref={player} src={src} preload="auto" loop={loop} aria-hidden="true" />
    {refused && <p className={css.soundHint} role="note">Suara belum menyala. Tekan OK di remote atau klik layar sekali.</p>}
  </>;
}
