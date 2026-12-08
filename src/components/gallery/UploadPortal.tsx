"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, Clock, EyeOff, Eye, ImageIcon, ImagePlus, Loader2, RotateCw, Tv, TriangleAlert, User, XCircle } from "lucide-react";
import { inParallel, photoAccept, uploadPhoto } from "./upload-client";
import styles from "./upload-portal.module.css";

type Item = { id: number; file: File; preview: string; state: "wait" | "busy" | "done" | "fail"; error?: string };

function Thumb({ src }: { src: string }) {
  const [broken, setBroken] = useState(false);
  // eslint-disable-next-line @next/next/no-img-element -- a local object URL, not optimisable
  return <span className={styles.thumb}>{broken ? <ImageIcon size={20} aria-hidden="true" /> : <img src={src} alt="" onError={() => setBroken(true)} />}</span>;
}

/** The public page behind an upload link: pick photos, they go up three at a time, a failed one can be tried again. */
export function UploadPortal({ token, eventTitle, label, problem, remaining, waits, toTv = false, sample }: { token: string; eventTitle: string; label: string; problem: string | null; remaining: number | null; waits: boolean; /** The link sends its photos to the TV as they arrive. */ toTv?: boolean; /** Dev previews only: files shown in a state, to see the page without uploading. */ sample?: { name: string; state: Item["state"]; error?: string }[] }) {
  const [items, setItems] = useState<Item[]>(() => (sample ?? []).map((row, index) => ({ id: -index - 1, file: new File([], row.name), preview: "", state: row.state, error: row.error })));
  const [running, setRunning] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const next = useRef(1);
  const urls = useRef<string[]>([]);
  useEffect(() => () => { urls.current.forEach(url => URL.revokeObjectURL(url)); }, []);
  const api = { start: `/api/unggah-foto/${token}`, complete: (id: string) => `/api/unggah-foto/${token}/${id}/complete` };
  const set = (id: number, patch: Partial<Item>) => setItems(list => list.map(item => item.id === id ? { ...item, ...patch } : item));

  async function run(batch: Item[]) {
    setRunning(true);
    await inParallel(batch, 3, async item => {
      set(item.id, { state: "busy", error: undefined });
      try { await uploadPhoto(item.file, api); set(item.id, { state: "done" }); }
      catch (cause) { set(item.id, { state: "fail", error: cause instanceof Error ? cause.message : "Gagal." }); }
    });
    setRunning(false);
  }
  function add(files: File[]) {
    const images = files.filter(file => /^image\//.test(file.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name));
    if (!images.length) return;
    const batch: Item[] = images.map(file => { const preview = URL.createObjectURL(file); urls.current.push(preview); return { id: next.current++, file, preview, state: "wait" }; });
    setItems(list => [...list, ...batch]);
    void run(batch);
    if (input.current) input.current.value = "";
  }
  function retry() {
    const again = items.filter(item => item.state === "fail").map(item => ({ ...item, state: "wait" as const }));
    setItems(list => list.map(item => item.state === "fail" ? { ...item, state: "wait", error: undefined } : item));
    void run(again);
  }

  const done = items.filter(item => item.state === "done").length;
  const failed = items.filter(item => item.state === "fail").length;
  const finished = items.length > 0 && !running && failed === 0 && done === items.length;
  return <main className={styles.page}><div className={styles.wrap}>
    <div className={styles.top}><span className={styles.logo} aria-hidden="true" /> Unggah foto</div>
    <header className={styles.head}>
      <h1>{eventTitle}</h1>
      <span className={styles.who}><User size={14} aria-hidden="true" /> {label}</span>
    </header>

    {problem ? <div className={styles.problem} role="alert">
      <TriangleAlert size={20} aria-hidden="true" />
      <div><strong>{problem.replace(/\.$/, "")}</strong><p>Minta tautan baru ke panitia acara.</p></div>
    </div> : <>
      <label className={styles.drop} data-over={over || undefined}
        onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); }}>
        <input ref={input} type="file" accept={photoAccept} multiple onChange={e => add([...(e.target.files ?? [])])} />
        <span className={styles.dropIcon}><ImagePlus size={28} aria-hidden="true" /></span>
        <span className={styles.dropTitle}>Pilih foto</span>
        <p className={styles.dropHint}>Bisa banyak sekaligus, dari galeri atau kamera.</p>
        <span className={styles.dropButton}><Camera size={18} aria-hidden="true" />&nbsp;Pilih atau ambil foto</span>
      </label>
      <ul className={styles.rules}>
        {toTv && <li data-accent><Tv size={14} aria-hidden="true" /> Langsung tampil di layar TV</li>}
        {remaining !== null && <li><ImageIcon size={14} aria-hidden="true" /> Sisa {Math.max(0, remaining - done)} foto</li>}
        {!toTv && <li>{waits ? <><EyeOff size={14} aria-hidden="true" /> Menunggu persetujuan panitia</> : <><Eye size={14} aria-hidden="true" /> Langsung tampil</>}</li>}
      </ul>
    </>}

    {items.length > 0 && <section className={styles.panel} aria-live="polite" aria-label="Foto yang diunggah">
      <div className={styles.panelHead}><strong>{finished ? "Selesai" : "Mengunggah"}</strong><span>{done} dari {items.length} terkirim</span></div>
      <div className={styles.bar} data-done={finished || undefined} role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={done}><i style={{ width: `${Math.round((done / items.length) * 100)}%` }} /></div>
      {finished && <p className={styles.thanks}><CheckCircle2 size={20} aria-hidden="true" /> Semua foto terkirim. Terima kasih!</p>}
      {failed > 0 && !running && <button type="button" className={styles.retry} onClick={retry}><RotateCw size={16} aria-hidden="true" /> Coba lagi {failed} foto</button>}
      <ul className={styles.files}>{items.map(item => <li key={item.id} className={styles.file} data-state={item.state}>
        {item.preview ? <Thumb src={item.preview} /> : <span className={styles.thumb}><ImageIcon size={20} aria-hidden="true" /></span>}
        <span className={styles.name}>{item.file.name}{item.error && <span className={styles.err}>{item.error}</span>}</span>
        <span className={styles.pill}>{item.state === "done" ? <><CheckCircle2 size={14} aria-hidden="true" /> Terkirim</> : item.state === "busy" ? <><Loader2 size={14} aria-hidden="true" /> Mengunggah</> : item.state === "fail" ? <><XCircle size={14} aria-hidden="true" /> Gagal</> : <><Clock size={14} aria-hidden="true" /> Menunggu</>}</span>
      </li>)}</ul>
    </section>}
  </div></main>;
}
