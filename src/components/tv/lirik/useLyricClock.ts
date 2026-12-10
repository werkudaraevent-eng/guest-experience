"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { lyricState, type LyricState, type SongLine } from "@/lib/tv/songs";

const keyOf = (state: LyricState) => `${state.current}|${state.previous}|${state.next.join(",")}|${state.gap ? `${state.gap.index}:${Math.ceil(state.gap.seconds)}` : ""}|${state.outro}`;

/**
 * The lyrics in step with the audio: the audio's own clock (`currentTime`) is read every animation frame, and on its
 * events, so a pause stops the lyrics and a jump lands on the right line. The page draws again only when what it shows
 * changes (a new line, a second of the countdown); `onFrame` gets every reading, for a progress bar.
 */
export function useLyricClock(audio: RefObject<HTMLAudioElement | null>, lines: readonly SongLine[], onFrame?: (seconds: number) => void): { state: LyricState; time: number } {
  const [seen, setSeen] = useState(() => ({ state: lyricState(lines, 0), time: 0 }));
  const frame = useRef(onFrame);
  useEffect(() => { frame.current = onFrame; }, [onFrame]);

  useEffect(() => {
    let last = "";
    let handle = 0;
    const read = () => {
      const seconds = audio.current?.currentTime ?? 0;
      const time = Number.isFinite(seconds) ? seconds : 0;
      frame.current?.(time);
      const state = lyricState(lines, time);
      const key = keyOf(state);
      if (key !== last) { last = key; setSeen({ state, time }); }
    };
    const loop = () => { read(); handle = window.requestAnimationFrame(loop); };
    if (typeof window.requestAnimationFrame === "function") handle = window.requestAnimationFrame(loop);
    // The audio's own events too: a TV that slows its frames down still follows a jump or a pause at once.
    const element = audio.current;
    const events = ["timeupdate", "seeked", "play", "pause", "loadedmetadata", "ended"] as const;
    events.forEach(name => element?.addEventListener(name, read));
    return () => {
      if (handle && typeof window.cancelAnimationFrame === "function") window.cancelAnimationFrame(handle);
      events.forEach(name => element?.removeEventListener(name, read));
    };
  }, [audio, lines]);

  return seen;
}
