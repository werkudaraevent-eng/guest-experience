"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { GoldMark, GoldRule, NightSky } from "@/components/wishing/Ornament";
import { isBreak, type LyricState, type SongLine } from "@/lib/tv/songs";
import css from "./lirik.module.css";

/** The event's line under the horse, from its key visual. */
export const LYRICS_THEME = "A Thousand Wishes · One Christmas, One Light";

/** A first size for the line being sung, by its length; the stage then shrinks it further if it still does not fit. */
export function fitOf(text: string): number {
  const length = text.trim().length;
  if (length <= 18) return 1;
  if (length <= 28) return 0.86;
  if (length <= 40) return 0.72;
  if (length <= 60) return 0.6;
  if (length <= 90) return 0.5;
  return 0.42;
}

/** The dim lines above and below get smaller as they get longer, so they never push past the screen. */
const sideFit = (text: string) => Math.min(1, Math.max(0.6, fitOf(text) + 0.15));

/** What the player has to show when the operator moves the lines by hand (a song without audio). */
export function manualState(lines: readonly SongLine[], index: number): LyricState {
  const sung = lines.map((line, at) => ({ line, at })).filter(({ line }) => !isBreak(line)).map(({ at }) => at);
  const position = sung.indexOf(index);
  const current = position >= 0 ? index : -1;
  const from = position >= 0 ? position + 1 : 0;
  return { current, previous: position > 0 ? sung[position - 1] : -1, next: sung.slice(from, from + 2), gap: null, outro: false };
}

/**
 * Shrinks the line being sung until it fits its slot, width and height (never cut short): 8% a step, down to a third.
 * Runs again when the line changes and when the stage changes size.
 */
function useShrinkToFit(text: string) {
  const slot = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const box = slot.current, words = line.current;
    if (!box || !words) return;
    const fit = () => {
      let shrink = 1;
      words.style.setProperty("--shrink", "1");
      words.removeAttribute("data-wrap");
      while (shrink > 0.34 && (words.scrollHeight > box.clientHeight + 1 || words.scrollWidth > box.clientWidth + 1)) {
        shrink *= 0.92;
        words.style.setProperty("--shrink", String(shrink));
      }
      // A word longer than the whole width even at the smallest size: let it break rather than spill out.
      if (words.scrollWidth > box.clientWidth + 1) words.setAttribute("data-wrap", "anywhere");
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(fit);
    watch.observe(box);
    return () => watch.disconnect();
  }, [text]);
  return { slot, line };
}

/**
 * The lyrics on the stage: the line before (dim), the line being sung (big, centred), the next one or two (dim). During an
 * instrumental gap a note and three dots that go out one by one in the last three seconds. `cover` replaces the lyrics
 * (the song's title before the start, the closing card at the end); the small header names the song while it plays.
 */
export function LyricsStage({ lines, state, title, artist, cover, live = true }: {
  lines: readonly SongLine[]; state: LyricState; title: string; artist: string; cover?: ReactNode;
  /** Whether the line being sung is read out to a screen reader (off in a small preview). */
  live?: boolean;
}) {
  const now = state.current >= 0 ? lines[state.current]?.text ?? "" : "";
  const music = !!state.gap || state.outro || state.current < 0;
  const { slot, line } = useShrinkToFit(music ? "" : `${state.current}\u0000${now}`);
  const left = state.gap ? Math.ceil(state.gap.seconds) : 0;
  // Above: the line before; during a gap or the outro, the line just sung.
  const above = music && state.current >= 0 ? state.current : state.previous;
  return <div className={css.stage} data-testid="lyrics-stage">
    <NightSky />
    <header className={css.head}>
      <GoldMark className={css.headMark} />
      {!cover && <div className={css.headSong}>
        <p className={css.headTitle}>{title}</p>
        {artist && <p className={css.headArtist}>{artist}</p>}
      </div>}
    </header>
    {cover ?? <div className={css.lyrics}>
      <p className={css.before}>{above >= 0 && <span key={above} className={css.fade} style={{ ["--fit" as string]: String(sideFit(lines[above].text)) }}>{lines[above].text}</span>}</p>
      <div ref={slot} className={css.slot}>
        {music
          ? <div className={css.gap} role="img" aria-label={state.gap ? `Musik. Baris berikutnya dalam ${left} detik.` : "Musik."}>
            <span className={css.note} aria-hidden>♪</span>
            {state.gap && <>
              <span className={css.dots} aria-hidden>{[3, 2, 1].map(step => <span key={step} className={css.dot} data-off={left < step ? "" : undefined} />)}</span>
              {left > 3 && <span className={css.seconds} aria-hidden>{left}</span>}
            </>}
          </div>
          : <p ref={line} key={state.current} className={`${css.now} ${css.enter}`} style={{ ["--fit" as string]: String(fitOf(now)) }}
            aria-live={live ? "polite" : undefined} data-testid="lyrics-now">{now}</p>}
      </div>
      <p className={css.after} data-testid="lyrics-next">
        {state.next.map((index, at) => <span key={`${index}-${at}`} className={css.fade} style={{ ["--fit" as string]: String(sideFit(lines[index].text)) }}>{lines[index].text}</span>)}
      </p>
    </div>}
  </div>;
}

/** The song before it starts: its title and singer, large, under the event's line; `children` are the buttons. */
export function SongCover({ title, artist, note, children }: { title: string; artist: string; note?: ReactNode; children?: ReactNode }) {
  return <div className={css.cover}>
    <p className={css.brand}>{LYRICS_THEME}</p>
    <GoldRule />
    <h1 className={css.title} data-long={title.length > 28 ? "" : undefined}>{title}</h1>
    {artist && <p className={css.artist}>{artist}</p>}
    {note && <p className={css.notice}>{note}</p>}
    {children && <div className={css.coverActions}>{children}</div>}
  </div>;
}

/** The end of the song: "Selamat Natal" under the horse. */
export function ClosingCard({ children }: { children?: ReactNode }) {
  return <div className={css.cover}>
    <p className={css.script}>Selamat Natal</p>
    <GoldRule />
    <p className={css.brand}>{LYRICS_THEME}</p>
    {children && <div className={css.coverActions}>{children}</div>}
  </div>;
}
