"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize, Minimize, Pause, Play, RotateCcw, Rewind, FastForward } from "lucide-react";
import { clock, isBreak, type PublicSong } from "@/lib/tv/songs";
import { tvSongAudioApi } from "@/lib/routes";
import { ClosingCard, LyricsStage, SongCover, manualState } from "./LyricsStage";
import { useLyricClock } from "./useLyricClock";
import css from "./lirik.module.css";

type Phase = "siap" | "main" | "selesai";
/** How long the control bar stays after the mouse last moved. */
const REST_MS = 3_000;
const STEP = 5;

/** Whether a key press came from a field where it types (no shortcut there). */
const typing = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) && !(target instanceof HTMLInputElement && target.type === "range"));

/**
 * The lyrics player for the main screen (/tv/lirik/{id}). A browser plays sound only after a press, so it opens on the
 * song's title with a big "Mulai". The lyrics follow the audio's own clock. Keys: Space play/pause, ← → five seconds,
 * Home from the start, F full screen. The control bar hides three seconds after the mouse rests. Without audio the operator
 * moves the lines (Space or → the next line, ← back), and the screen says so before the start.
 */
export function LyricsPlayer({ song }: { song: PublicSong }) {
  const manual = !song.hasAudio;
  const audio = useRef<HTMLAudioElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const seek = useRef<HTMLInputElement>(null);
  const timeLabel = useRef<HTMLSpanElement>(null);
  const dragging = useRef(false);
  const [phase, setPhase] = useState<Phase>("siap");
  const [paused, setPaused] = useState(true);
  const [awake, setAwake] = useState(true);
  const [full, setFull] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [length, setLength] = useState(song.duration ?? 0);
  const [index, setIndex] = useState(-1);
  const sung = useMemo(() => song.lines.map((line, at) => ({ line, at })).filter(({ line }) => !isBreak(line)).map(({ at }) => at), [song.lines]);

  const onFrame = useCallback((seconds: number) => {
    if (seek.current && !dragging.current) seek.current.value = String(seconds);
    if (timeLabel.current) timeLabel.current.textContent = clock(seconds);
  }, []);
  const timed = useLyricClock(audio, song.lines, onFrame);
  const state = manual ? manualState(song.lines, index) : timed.state;

  /* ——— Audio ——— */
  const play = useCallback(async () => {
    const element = audio.current;
    if (!element) return;
    try { await element.play(); setProblem(null); }
    catch { setProblem("Audio belum bisa diputar. Periksa sambungan internet dan suara, lalu tekan Putar."); }
  }, []);
  const start = () => {
    setPhase("main");
    if (manual) { setIndex(-1); return; }
    if (audio.current) audio.current.currentTime = 0;
    void play();
  };
  const toggle = useCallback(() => {
    const element = audio.current;
    if (!element) return;
    if (element.paused) void play(); else element.pause();
  }, [play]);
  const jump = useCallback((by: number) => {
    const element = audio.current;
    if (!element) return;
    const end = Number.isFinite(element.duration) ? element.duration : Infinity;
    element.currentTime = Math.min(Math.max(0, element.currentTime + by), end);
  }, []);
  const restart = useCallback(() => {
    setPhase("main");
    if (manual) { setIndex(-1); return; }
    if (!audio.current) return;
    audio.current.currentTime = 0;
    void play();
  }, [manual, play]);
  /** By hand: the next sung line, or the closing card after the last; back from the closing card to the last line. */
  const step = (by: 1 | -1) => {
    if (phase === "selesai" && by === -1) { setPhase("main"); return; }
    setPhase("main");
    const at = sung.indexOf(index);
    if (by === 1 && at === sung.length - 1) { setPhase("selesai"); return; }
    const next = at + by;
    setIndex(next < 0 ? -1 : sung[Math.min(next, sung.length - 1)] ?? -1);
  };
  const fullscreen = useCallback(() => {
    if (typeof document === "undefined") return;
    if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined);
    else void root.current?.requestFullscreen?.().catch(() => undefined);
  }, []);

  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    const onPlay = () => setPaused(false);
    const onPause = () => setPaused(true);
    const onEnd = () => { setPaused(true); setPhase("selesai"); };
    const onMeta = () => { if (Number.isFinite(element.duration) && element.duration > 0) setLength(element.duration); };
    const onError = () => setProblem("Audio lagu gagal dimuat. Periksa sambungan internet lalu muat ulang halaman, atau lanjutkan lirik dengan tombol.");
    element.addEventListener("play", onPlay); element.addEventListener("pause", onPause); element.addEventListener("ended", onEnd);
    element.addEventListener("loadedmetadata", onMeta); element.addEventListener("error", onError);
    return () => {
      element.removeEventListener("play", onPlay); element.removeEventListener("pause", onPause); element.removeEventListener("ended", onEnd);
      element.removeEventListener("loadedmetadata", onMeta); element.removeEventListener("error", onError);
    };
  }, []);

  useEffect(() => {
    const change = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);

  /* ——— The control bar rests three seconds after the mouse ——— */
  const bar = useRef<HTMLDivElement>(null);
  const rest = useRef(0);
  const schedule = useCallback(() => {
    window.clearTimeout(rest.current);
    rest.current = window.setTimeout(function hide() {
      // Not while the keyboard is on one of its buttons.
      if (bar.current?.contains(document.activeElement)) { rest.current = window.setTimeout(hide, REST_MS); return; }
      setAwake(false);
    }, REST_MS);
  }, []);
  const wake = useCallback(() => { setAwake(true); schedule(); }, [schedule]);
  useEffect(() => {
    schedule();
    window.addEventListener("pointermove", wake);
    window.addEventListener("pointerdown", wake);
    return () => { window.clearTimeout(rest.current); window.removeEventListener("pointermove", wake); window.removeEventListener("pointerdown", wake); };
  }, [schedule, wake]);

  /* ——— Keys ——— */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || typing(event.target)) return;
      const key = event.key;
      if (key === "f" || key === "F") { event.preventDefault(); fullscreen(); return; }
      if (phase === "siap") {
        if (key === " " || (key === "Enter" && !(event.target instanceof HTMLButtonElement))) { event.preventDefault(); start(); }
        return;
      }
      wake();
      if (key === "Home") { event.preventDefault(); restart(); return; }
      if (manual) {
        if (key === " " || key === "ArrowRight" || key === "PageDown") { event.preventDefault(); step(1); }
        else if (key === "ArrowLeft" || key === "PageUp") { event.preventDefault(); step(-1); }
        return;
      }
      if (key === " " || key === "k" || key === "K") { event.preventDefault(); if (phase === "selesai") restart(); else toggle(); }
      else if (key === "ArrowRight") { event.preventDefault(); jump(STEP); }
      else if (key === "ArrowLeft") { event.preventDefault(); if (phase === "selesai") setPhase("main"); jump(-STEP); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const totalSung = sung.length;
  const position = sung.indexOf(index) + 1;
  const cover = phase === "siap"
    ? <SongCover title={song.title} artist={song.artist}
      note={manual ? "Lagu ini belum punya audio. Lirik maju dengan tombol Spasi atau panah kanan." : totalSung === 0 ? "Lagu ini belum punya lirik." : undefined}>
      <button type="button" className={css.start} onClick={start} autoFocus><Play size={26} aria-hidden fill="currentColor" />Mulai</button>
    </SongCover>
    : phase === "selesai"
      ? <ClosingCard><button type="button" className={css.ghost} onClick={restart}><RotateCcw size={20} aria-hidden />Putar lagi</button></ClosingCard>
      : undefined;

  return <div ref={root} className={css.player} data-rest={phase !== "siap" && !awake ? "" : undefined} onFocus={wake}>
    {song.hasAudio && <audio ref={audio} src={tvSongAudioApi(song.id)} preload="auto" />}
    <LyricsStage lines={song.lines} state={state} title={song.title} artist={song.artist} cover={cover} />
    {problem && <p className={css.alert} role="alert">{problem}
      {!manual && <button type="button" onClick={() => { setProblem(null); void play(); }}>Putar</button>}
    </p>}
    {phase !== "siap" && <div ref={bar} className={css.bar} data-hidden={awake ? undefined : ""} role="toolbar" aria-label="Kendali lagu">
      <button type="button" onClick={restart} aria-label="Dari awal (Home)" title="Dari awal (Home)"><RotateCcw size={20} aria-hidden /></button>
      {manual ? <>
        <button type="button" onClick={() => step(-1)} aria-label="Baris sebelumnya (panah kiri)"><ChevronLeft size={22} aria-hidden />Sebelumnya</button>
        <button type="button" className={css.play} onClick={() => step(1)} aria-label="Baris berikutnya (Spasi)">Berikutnya<ChevronRight size={22} aria-hidden /></button>
        <span className={css.time}>Baris {position} dari {totalSung}</span>
      </> : <>
        <button type="button" onClick={() => jump(-STEP)} aria-label="Mundur 5 detik (panah kiri)" title="Mundur 5 detik"><Rewind size={20} aria-hidden /></button>
        <button type="button" className={css.play} onClick={phase === "selesai" ? restart : toggle} aria-label={paused ? "Putar (Spasi)" : "Jeda (Spasi)"}>
          {paused ? <Play size={22} aria-hidden fill="currentColor" /> : <Pause size={22} aria-hidden fill="currentColor" />}
        </button>
        <button type="button" onClick={() => jump(STEP)} aria-label="Maju 5 detik (panah kanan)" title="Maju 5 detik"><FastForward size={20} aria-hidden /></button>
        <label className={css.seek}>
          <span className={css.srOnly}>Posisi lagu</span>
          <span ref={timeLabel} className={css.time}>0:00</span>
          <input ref={seek} type="range" min={0} max={Math.max(1, length)} step={0.1} defaultValue={0}
            onPointerDown={() => { dragging.current = true; }} onPointerUp={() => { dragging.current = false; }}
            onChange={event => { if (audio.current) audio.current.currentTime = Number(event.target.value); }} />
          <span className={css.time}>{clock(length)}</span>
        </label>
      </>}
      <button type="button" onClick={fullscreen} aria-label={full ? "Keluar layar penuh (F)" : "Layar penuh (F)"} title={full ? "Keluar layar penuh (F)" : "Layar penuh (F)"}>
        {full ? <Minimize size={20} aria-hidden /> : <Maximize size={20} aria-hidden />}
      </button>
    </div>}
  </div>;
}
