"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Copy, ExternalLink, FastForward, FileAudio, Pause, Play, Rewind, RotateCcw, Trash2, Undo2 } from "lucide-react";
import { Notice } from "@/components/ui";
import { ConsoleButton, ConsoleButtonLink, FilterChips } from "@/components/console";
import { Sheet, SheetError } from "@/components/admin/wam-acara/isi/Sheet";
import type { ConfirmOptions } from "@/components/pra-wam/ConfirmDialog";
import { AdminApiError, adminRequest, errorMessage } from "@/components/admin/shared/api";
import { putFile, putProblem } from "@/components/pra-wam/photoUpload";
import { LyricsStage } from "@/components/tv/lirik/LyricsStage";
import { useLyricClock } from "@/components/tv/lirik/useLyricClock";
import { wishFonts } from "@/components/wishing/font";
import {
  clock, isBreak, linesToText, nextUntimed, parseLyrics, SONG_AUDIO_ACCEPT, SONG_AUDIO_BYTES, SONG_SECONDS_MOST, songAudioMime, stampLine, timingSummary,
  type SongAdmin, type SongLine,
} from "@/lib/tv/songs";
import { praWamTvApi, tvSongAudioApi, tvSongPath } from "@/lib/routes";
import type { SongsAdmin } from "@/lib/server/tv/songs";
import css from "./tv-songs.module.css";

type Tab = "lirik" | "tandai" | "coba";
type Busy = null | "simpan" | "unggah" | "hapus";
/** A stamp, to undo it: which line, and the time it had before. */
type Stamp = { index: number; before: number | null };
const STEP = 5;
const NUDGE = 0.25;

/** An audio file's length in seconds, as this browser reads it; undefined when it cannot. */
function durationOf(file: File): Promise<number | undefined> {
  return new Promise(resolve => {
    let settled = false;
    const address = URL.createObjectURL(file);
    const done = (value: number | undefined) => { if (settled) return; settled = true; URL.revokeObjectURL(address); resolve(value); };
    try {
      const probe = document.createElement("audio");
      probe.preload = "metadata";
      probe.onloadedmetadata = () => done(Number.isFinite(probe.duration) && probe.duration > 0 && probe.duration <= SONG_SECONDS_MOST ? Math.round(probe.duration * 100) / 100 : undefined);
      probe.onerror = () => done(undefined);
      probe.src = address;
    } catch { done(undefined); }
    window.setTimeout(() => done(undefined), 8_000);
  });
}
const sizeLabel = (bytes: number) => `${(bytes / 1024 / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;
const kindLabel = (mime: string | null) => mime === "audio/mpeg" ? "MP3" : mime === "audio/wav" ? "WAV" : mime === "audio/ogg" ? "OGG" : mime === "audio/aac" ? "AAC" : mime ? "M4A" : "";

/**
 * One song of Lirik lagu, in a sheet: its title and singer, its audio, its lyrics pasted as text ("Lirik"); then
 * "Tandai waktu": the audio plays and "Baris berikutnya" (or Space) stamps the moment on the next line without a time,
 * "Ulangi baris" undoes the last stamp and goes back a little, each line can be moved a quarter second either way, and
 * the line being sung is lit while the audio plays; "Coba" shows the player as the main screen will. Nothing is saved
 * until Simpan (an audio upload is kept at once, with the song).
 */
export function SongEditor({ song, storageReady, confirm, onSaved, onClose }: {
  song: SongAdmin | null; storageReady: boolean;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  /** The list after a change; `closing` when the song is gone. */
  onSaved: (list: SongsAdmin, closing?: boolean) => void;
  onClose: () => void;
}) {
  const [id, setId] = useState(song?.id ?? null);
  const [title, setTitle] = useState(song?.title ?? "");
  const [artist, setArtist] = useState(song?.artist ?? "");
  const [text, setText] = useState(() => linesToText(song?.lines ?? []));
  const [lines, setLines] = useState<SongLine[]>(song?.lines ?? []);
  const [saved, setSaved] = useState(() => JSON.stringify({ title: song?.title ?? "", artist: song?.artist ?? "", lines: song?.lines ?? [] }));
  const [sound, setSound] = useState({ has: song?.hasAudio ?? false, mime: song?.audioMime ?? null, bytes: song?.audioBytes ?? null, duration: song?.duration ?? null });
  const [local, setLocal] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("lirik");
  const [busy, setBusy] = useState<Busy>(null);
  const [progress, setProgress] = useState("");
  const [refused, setRefused] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [history, setHistory] = useState<Stamp[]>([]);
  const [paused, setPaused] = useState(true);
  const audio = useRef<HTMLAudioElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const clockLabel = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const rows = useRef(new Map<number, HTMLLIElement>());

  const dirty = JSON.stringify({ title: title.trim(), artist: artist.trim(), lines }) !== saved;
  const source = local ?? (sound.has && id ? tvSongAudioApi(id) : null);
  const onFrame = useCallback((seconds: number) => {
    if (clockLabel.current) clockLabel.current.textContent = `${clock(seconds)} / ${clock(audio.current && Number.isFinite(audio.current.duration) ? audio.current.duration : sound.duration ?? 0)}`;
  }, [sound.duration]);
  const { state } = useLyricClock(audio, lines, onFrame);
  const target = nextUntimed(lines);
  const sung = useMemo(() => lines.filter(line => !isBreak(line)).length, [lines]);

  useEffect(() => () => { if (local) URL.revokeObjectURL(local); }, [local]);
  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    const onPlay = () => setPaused(false), onPause = () => setPaused(true);
    element.addEventListener("play", onPlay); element.addEventListener("pause", onPause); element.addEventListener("ended", onPause);
    return () => { element.pause?.(); element.removeEventListener("play", onPlay); element.removeEventListener("pause", onPause); element.removeEventListener("ended", onPause); };
  }, []);
  // The line being sung stays in view in Tandai waktu while the audio plays.
  const singing = state.current;
  useEffect(() => {
    if (tab !== "tandai" || paused || singing < 0) return;
    const still = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rows.current.get(singing)?.scrollIntoView?.({ block: "nearest", behavior: still ? "auto" : "smooth" });
  }, [singing, tab, paused]);

  /* ——— Audio controls ——— */
  const toggle = () => {
    const element = audio.current;
    if (!element || !source) return;
    if (element.paused) element.play().catch(() => setRefused("Audio belum bisa diputar. Coba lagi.")); else element.pause();
  };
  const jump = (by: number) => { const element = audio.current; if (element) element.currentTime = Math.max(0, element.currentTime + by); };
  const seekTo = (seconds: number) => { const element = audio.current; if (element && source) element.currentTime = seconds; };

  /* ——— Marking ——— */
  const stamp = useCallback(() => {
    const index = nextUntimed(lines);
    if (index < 0) return;
    setHistory(list => [...list, { index, before: lines[index].at }]);
    setLines(stampLine(lines, index, audio.current?.currentTime ?? 0));
  }, [lines]);
  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    const was = lines[last.index]?.at;
    setHistory(history.slice(0, -1));
    setLines(stampLine(lines, last.index, last.before));
    // Back a little before the undone line, to stamp it again.
    if (typeof was === "number") seekTo(Math.max(0, was - 2));
  };
  const nudge = (index: number, by: number) => {
    const at = lines[index]?.at;
    if (at === null || at === undefined) return;
    setLines(stampLine(lines, index, Math.max(0, at + by)));
  };
  const clearTimes = async () => {
    if (!(await confirm({ title: "Mulai ulang penandaan?", body: "Semua waktu baris dihapus. Liriknya tetap. Perubahan ini baru tersimpan setelah Simpan.", confirmLabel: "Hapus semua waktu", danger: true }))) return;
    setLines(lines.map(line => ({ ...line, at: null })));
    setHistory([]);
    seekTo(0);
  };
  useEffect(() => {
    if (tab !== "tandai") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== " " || event.ctrlKey || event.metaKey || event.altKey) return;
      const element = event.target as HTMLElement | null;
      if (element && (element.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName))) return;
      // Not while another dialog (a confirmation) is over the editor.
      const owner = element?.closest?.("dialog");
      if (owner && panel.current && !owner.contains(panel.current)) return;
      event.preventDefault();
      if (!event.repeat) stamp();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, stamp]);

  /* ——— Saving ——— */
  const body = () => ({ title: title.trim(), artist: artist.trim(), lines });
  async function save() {
    if (!title.trim()) { setRefused("Isi judul lagu."); setTab("lirik"); return; }
    setBusy("simpan"); setRefused(null); setNote(null);
    try {
      const sent = body();
      const done = id
        ? await adminRequest<SongsAdmin>(praWamTvApi.song(id), { method: "PATCH", body: JSON.stringify(sent) })
        : await adminRequest<SongsAdmin & { id: string }>(praWamTvApi.songs, { method: "POST", body: JSON.stringify(sent) });
      if (!id && done.data && "id" in done.data) setId(done.data.id as string);
      setSaved(JSON.stringify(sent));
      setNote(done.message);
      if (done.data) onSaved(done.data);
    } catch (error) { setRefused(errorMessage(error)); }
    finally { setBusy(null); }
  }
  async function remove() {
    if (!id) return;
    if (!(await confirm({ title: "Hapus lagu ini?", body: `${title || "Lagu ini"} dihapus bersama audionya. Layar yang sedang membukanya tidak bisa memutarnya lagi.`, confirmLabel: "Hapus", danger: true }))) return;
    setBusy("hapus"); setRefused(null);
    try {
      const done = await adminRequest<SongsAdmin>(praWamTvApi.song(id), { method: "DELETE" });
      if (done.data) onSaved(done.data, true);
    } catch (error) { setRefused(errorMessage(error)); setBusy(null); }
  }
  async function close() {
    if (busy) return;
    if (dirty && !(await confirm({ title: "Tutup tanpa menyimpan?", body: "Perubahan judul, lirik, atau waktu baris belum tersimpan.", confirmLabel: "Tutup", cancelLabel: "Kembali" }))) return;
    onClose();
  }

  /* ——— Audio upload: the song is kept first when it is new ——— */
  async function upload(file: File) {
    const mime = songAudioMime(file.type, file.name);
    if (!mime) { setRefused("Pilih berkas audio MP3, M4A, WAV, atau OGG."); return; }
    if (file.size > SONG_AUDIO_BYTES) { setRefused("Berkas audio lebih dari 30 MB. Simpan sebagai MP3 dulu."); return; }
    setBusy("unggah"); setRefused(null); setNote(null); setProgress("Menyiapkan unggahan…");
    try {
      let songId = id;
      if (!songId) {
        const named = title.trim() || file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 80) || "Lagu";
        const made = await adminRequest<SongsAdmin & { id: string }>(praWamTvApi.songs, { method: "POST", body: JSON.stringify({ ...body(), title: named }) });
        songId = made.data!.id;
        setId(songId); setTitle(named);
        setSaved(JSON.stringify({ ...body(), title: named }));
      }
      const duration = await durationOf(file);
      const agreed = { songId, mime, size: file.size };
      const start = await adminRequest<{ key: string; uploadUrl: string; token: string }>(praWamTvApi.songAudioStart, { method: "POST", body: JSON.stringify(agreed) });
      const problem = putProblem(await putFile(start.data!.uploadUrl, file, mime, share => setProgress(`Mengunggah ${file.name}: ${Math.round(share * 100)}%`)));
      if (problem) throw new AdminApiError(problem);
      setProgress("Memeriksa berkas…");
      const done = await adminRequest<SongsAdmin>(praWamTvApi.songAudioConfirm, { method: "POST", body: JSON.stringify({ ...agreed, key: start.data!.key, token: start.data!.token, ...(duration ? { duration } : {}) }) });
      setSound({ has: true, mime, bytes: file.size, duration: duration ?? null });
      setLocal(URL.createObjectURL(file));
      setNote(`${done.message} ${sung ? "Lanjut ke Tandai waktu." : "Tempel liriknya di bawah."}`);
      if (done.data) onSaved(done.data);
    } catch (error) { setRefused(errorMessage(error)); }
    finally { setBusy(null); setProgress(""); }
  }

  async function copyAddress() {
    if (!id) return;
    const address = new URL(tvSongPath(id), window.location.origin).toString();
    try { await navigator.clipboard.writeText(address); setNote(`Alamat disalin: ${address}`); }
    catch { setNote(`Salin alamat ini: ${address}`); }
  }

  const transport = <div className={css.transport}>
    <ConsoleButton onClick={() => jump(-STEP)} disabled={!source} aria-label="Mundur 5 detik" icon={<Rewind size={18} aria-hidden />}>5 dtk</ConsoleButton>
    <ConsoleButton variant="primary" onClick={toggle} disabled={!source} icon={paused ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}>{paused ? "Putar" : "Jeda"}</ConsoleButton>
    <ConsoleButton onClick={() => jump(STEP)} disabled={!source} aria-label="Maju 5 detik" icon={<FastForward size={18} aria-hidden />}>5 dtk</ConsoleButton>
    <span ref={clockLabel} className={css.clock} aria-label="Posisi audio">{`0:00 / ${clock(sound.duration ?? 0)}`}</span>
  </div>;

  return <SheetError.Provider value={refused}>
    <Sheet wide title={id ? title || "Lagu" : "Tambah lagu"} subtitle={timingSummary(lines)} busy={!!busy} onClose={() => void close()} onSubmit={() => void save()}
      footer={<>
        {id && <ConsoleButton className={`${css.push} ${css.danger}`} disabled={!!busy} onClick={() => void remove()} icon={<Trash2 size={18} aria-hidden />}>{busy === "hapus" ? "Menghapus…" : "Hapus"}</ConsoleButton>}
        <ConsoleButton disabled={!!busy} onClick={() => void close()}>Tutup</ConsoleButton>
        <ConsoleButton type="submit" variant="primary" disabled={!!busy}>{busy === "simpan" ? "Menyimpan…" : "Simpan"}</ConsoleButton>
      </>}>
      <div ref={panel} className={css.editor}>
        <audio ref={audio} src={source ?? undefined} preload="auto" />
        {note && <Notice tone="success">{note}</Notice>}
        {id && <div className={css.actions}>
          <ConsoleButtonLink href={tvSongPath(id)} target="_blank" rel="noopener" icon={<ExternalLink size={18} aria-hidden />}>Buka layar lirik</ConsoleButtonLink>
          <ConsoleButton onClick={() => void copyAddress()} icon={<Copy size={18} aria-hidden />}>Salin alamat</ConsoleButton>
          {dirty && <p className={css.hint}>Simpan dulu agar layar memakai perubahan terbaru.</p>}
        </div>}
        <FilterChips label="Bagian" value={tab} onChange={setTab} chips={[{ value: "lirik", label: "Lirik" }, { value: "tandai", label: "Tandai waktu" }, { value: "coba", label: "Coba" }]} />

        {tab === "lirik" && <>
          <div className={css.fields}>
            <div className={css.field}>
              <label htmlFor="lagu-judul">Judul lagu</label>
              <input id="lagu-judul" value={title} maxLength={80} required disabled={!!busy} onChange={event => setTitle(event.target.value)} />
            </div>
            <div className={css.field}>
              <label htmlFor="lagu-penyanyi">Penyanyi (opsional)</label>
              <input id="lagu-penyanyi" value={artist} maxLength={80} disabled={!!busy} onChange={event => setArtist(event.target.value)} />
            </div>
          </div>
          <div className={css.audio}>
            <p className={css.hint}>{sound.has
              ? <><strong>Audio: {kindLabel(sound.mime)}</strong>{sound.bytes ? ` · ${sizeLabel(sound.bytes)}` : ""}{sound.duration ? ` · ${clock(sound.duration)}` : ""}</>
              : <>Belum ada audio. MP3, M4A, WAV, atau OGG, paling besar 30 MB.</>}</p>
            <input ref={fileInput} className={css.file} type="file" accept={SONG_AUDIO_ACCEPT} tabIndex={-1} aria-hidden="true"
              onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void upload(file); }} />
            <ConsoleButton icon={<FileAudio size={18} aria-hidden />} disabled={!!busy || !storageReady} onClick={() => fileInput.current?.click()}>
              {busy === "unggah" ? "Mengunggah…" : sound.has ? "Ganti audio" : "Unggah audio"}
            </ConsoleButton>
            {progress && <p className={css.hint} aria-live="polite" style={{ flexBasis: "100%" }}>{progress}</p>}
            {!storageReady && <p className={css.hint} style={{ flexBasis: "100%" }}>Penyimpanan berkas belum disiapkan, jadi audio belum bisa diunggah.</p>}
          </div>
          <div className={css.field}>
            <label htmlFor="lagu-lirik">Lirik</label>
            <textarea id="lagu-lirik" value={text} rows={14} disabled={!!busy} aria-describedby="lagu-lirik-ket" spellCheck={false}
              placeholder="Tempel lirik di sini, satu baris per baris"
              onChange={event => { const value = event.target.value; setText(value); setLines(before => parseLyrics(value, before)); setHistory([]); }} />
            <p id="lagu-lirik-ket" className={css.hint}>Satu baris lirik per baris. Kosongkan satu baris di antara bait. Waktu baris yang tidak berubah tetap tersimpan.</p>
          </div>
        </>}

        {tab === "tandai" && <>
          {!sung ? <p className={css.hint}>Tempel lirik dulu di bagian Lirik.</p> : !source ? <p className={css.hint}>Unggah audio dulu di bagian Lirik. Tanpa audio, layar lirik maju dengan tombol Spasi.</p> : <>
            <p className={css.hint}>Putar lagunya, lalu tekan <strong>Baris berikutnya</strong> (atau Spasi) tepat saat baris mulai dinyanyikan.</p>
            {transport}
            <button type="button" className={css.stamp} onClick={stamp} disabled={target < 0} data-testid="stamp">
              <strong>{target < 0 ? "Semua baris sudah bertanda waktu" : "Baris berikutnya (Spasi)"}</strong>
              {target >= 0 && <span>{lines[target].text}</span>}
            </button>
            <div className={css.actions}>
              <ConsoleButton onClick={undo} disabled={!history.length} icon={<Undo2 size={18} aria-hidden />}>Ulangi baris</ConsoleButton>
              <ConsoleButton onClick={() => void clearTimes()} disabled={!lines.some(line => line.at !== null)} icon={<RotateCcw size={18} aria-hidden />}>Mulai ulang penandaan</ConsoleButton>
            </div>
          </>}
          {sung > 0 && <ol className={css.lines} aria-label="Baris lirik">
            {lines.map((line, index) => isBreak(line)
              ? <li key={index} className={css.break} aria-hidden />
              : <li key={index} ref={element => { if (element) rows.current.set(index, element); else rows.current.delete(index); }} className={css.lineRow}
                aria-current={index === state.current ? "true" : undefined} data-next={index === target ? "" : undefined} data-untimed={line.at === null ? "" : undefined}>
                <button type="button" className={css.at} disabled={line.at === null || !source} onClick={() => line.at !== null && seekTo(line.at)}
                  aria-label={line.at === null ? "Belum bertanda waktu" : `Putar dari ${clock(line.at, true)}`}>{line.at === null ? "—" : clock(line.at, true)}</button>
                <span className={css.lineText}>{line.text}</span>
                <span className={css.nudges}>
                  <button type="button" className={css.nudge} disabled={line.at === null} onClick={() => nudge(index, -NUDGE)} aria-label={`${line.text}: 0,25 detik lebih awal`}>−0,25</button>
                  <button type="button" className={css.nudge} disabled={line.at === null} onClick={() => nudge(index, NUDGE)} aria-label={`${line.text}: 0,25 detik lebih lambat`}>+0,25</button>
                </span>
              </li>)}
          </ol>}
        </>}

        {tab === "coba" && <>
          <p className={css.hint}>Seperti di layar utama. Layar sebenarnya membuka dengan judul dan tombol Mulai.</p>
          <div className={`${css.preview} ${wishFonts}`}>
            <LyricsStage lines={lines} state={state} title={title || "Lagu"} artist={artist} live={false} />
          </div>
          {source ? transport : <p className={css.hint}>Unggah audio dulu agar lirik bisa dicoba bersama lagunya.</p>}
        </>}
      </div>
    </Sheet>
  </SheetError.Provider>;
}
