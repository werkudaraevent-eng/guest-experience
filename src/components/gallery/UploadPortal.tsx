"use client";

import { useRef, useState } from "react";
import { CheckCircle2, ImagePlus, RotateCw, TriangleAlert } from "lucide-react";
import { inParallel, photoAccept, uploadPhoto } from "./upload-client";
import styles from "./upload-portal.module.css";

type Item = { id: number; file: File; state: "wait" | "busy" | "done" | "fail"; error?: string };

/** The public page behind an upload link: pick photos, they go up three at a time, a failed one can be tried again. */
export function UploadPortal({ token, eventTitle, label, problem, remaining, waits }: { token: string; eventTitle: string; label: string; problem: string | null; remaining: number | null; waits: boolean }) {
  const [items, setItems] = useState<Item[]>([]);
  const [running, setRunning] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const next = useRef(1);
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
    const batch: Item[] = images.map(file => ({ id: next.current++, file, state: "wait" }));
    setItems(list => [...list, ...batch]);
    void run(batch);
    if (input.current) input.current.value = "";
  }

  const done = items.filter(item => item.state === "done").length;
  const failed = items.filter(item => item.state === "fail");
  const left = items.length - done - failed.length;
  return <main className={styles.page}>
    <header className={styles.head}>
      <p className={styles.kicker}>Unggah foto</p>
      <h1>{eventTitle}</h1>
      <p className={styles.sub}>{label}</p>
    </header>

    {problem ? <p className={styles.problem} role="alert"><TriangleAlert size={18} aria-hidden="true" /> {problem} Minta tautan baru ke panitia.</p> : <>
      <label className={styles.drop} data-over={over || undefined}
        onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); }}>
        <input ref={input} type="file" accept={photoAccept} multiple onChange={e => add([...(e.target.files ?? [])])} />
        <ImagePlus size={32} aria-hidden="true" />
        <strong>Pilih foto</strong>
        <span>Bisa banyak sekaligus. Dari galeri atau kamera HP.</span>
      </label>
      <p className={styles.hint}>
        {remaining !== null && <>Sisa jatah tautan ini: {Math.max(0, remaining - done)} foto. </>}
        {waits ? "Foto menunggu persetujuan panitia sebelum tampil." : "Foto langsung tampil."}
      </p>
    </>}

    {items.length > 0 && <section aria-live="polite" className={styles.list}>
      <p className={styles.summary}><b>{done}</b> terkirim{left > 0 && <> · <b>{left}</b> berjalan</>}{failed.length > 0 && <> · <b>{failed.length}</b> gagal</>}</p>
      {failed.length > 0 && !running && <button type="button" className={styles.retry} onClick={() => { const again = failed.map(item => ({ ...item, state: "wait" as const })); setItems(list => list.map(item => item.state === "fail" ? { ...item, state: "wait" } : item)); void run(again); }}><RotateCw size={16} aria-hidden="true" /> Coba lagi {failed.length} foto</button>}
      <ul>{items.map(item => <li key={item.id} data-state={item.state}>
        <span className={styles.name}>{item.file.name}</span>
        <span className={styles.state}>{item.state === "done" ? <><CheckCircle2 size={16} aria-hidden="true" /> Terkirim</> : item.state === "busy" ? "Mengunggah…" : item.state === "fail" ? item.error : "Menunggu"}</span>
      </li>)}</ul>
    </section>}
  </main>;
}
