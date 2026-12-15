"use client";

import { ArrowDown, ArrowUp, ExternalLink, Plus, SkipForward, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { newId, readScreen, removeFile, saveFile, watchScreen, writeScreen, type Scene, type SceneKind, type ScreenState } from "./store";
import css from "./screen.module.css";

const KINDS: { kind: SceneKind; label: string }[] = [
  { kind: "video", label: "Video" }, { kind: "image", label: "Gambar" }, { kind: "qr", label: "QR" },
  { kind: "album", label: "Wall / galeri" }, { kind: "text", label: "Teks" },
];
const KIND_LABEL: Record<SceneKind, string> = { video: "Video", image: "Gambar", qr: "QR", album: "Wall / galeri", text: "Teks" };
const ALBUMS = [
  { address: "/up/ctl/wall", label: "Wishing Wall CTL" },
  { address: "/up/ctl-foto/wall", label: "Galeri foto CTL" },
];

/**
 * The operator's panel (prototipe, 15 Des 2026), phone first: the scenes in rundown order, a big button on each to put it
 * on the screen at once, Berikutnya to follow the rundown, an auto mode, and a form to add a scene.
 */
export function ScreenControl({ displayPath }: { displayPath: string }) {
  const [state, setState] = useState<ScreenState | null>(null);
  const [adding, setAdding] = useState(false);
  useEffect(() => watchScreen(setState), []);
  if (!state) return <main className={css.panel} />;
  const save = (change: Partial<ScreenState>) => writeScreen({ ...readScreen(), ...change });
  const live = state.scenes.find(scene => scene.id === state.live) ?? null;
  const next = () => {
    if (!state.scenes.length) return;
    const at = state.scenes.findIndex(scene => scene.id === state.live);
    save({ live: state.scenes[(at + 1) % state.scenes.length].id });
  };
  const move = (index: number, by: number) => {
    const scenes = [...state.scenes];
    const [item] = scenes.splice(index, 1);
    scenes.splice(index + by, 0, item);
    save({ scenes });
  };
  const remove = (scene: Scene) => {
    if (!window.confirm(`Hapus adegan "${scene.title}"?`)) return;
    if (scene.kind === "video" || scene.kind === "image") void removeFile(scene.source);
    save({ scenes: state.scenes.filter(item => item.id !== scene.id), live: state.live === scene.id ? null : state.live });
  };

  return <main className={css.panel}>
    <header className={css.bar}>
      <h1>Layar acara</h1>
      <a className={css.button} href={displayPath} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden />Buka layar</a>
    </header>
    <div className={css.body}>
      <section className={css.liveBox} aria-live="polite">
        <small>Sedang tampil</small>
        <strong>{live ? live.title : "Layar kosong"}</strong>
        <div className={css.liveActions}>
          <button type="button" className={css.primary} onClick={next} disabled={!state.scenes.length}><SkipForward size={16} aria-hidden />Berikutnya</button>
          <button type="button" className={css.button} onClick={() => save({ live: null })} disabled={!live}><X size={16} aria-hidden />Kosongkan layar</button>
          <label className={css.switch} style={{ color: "#fff" }}>
            <input type="checkbox" checked={state.auto} onChange={event => save({ auto: event.target.checked })} />Otomatis berputar
          </label>
        </div>
      </section>

      {state.scenes.length === 0 && !adding && <p className={css.empty}>Belum ada adegan. Tambah video bumper, QR, atau Wall sesuai rundown.</p>}
      <ol className={css.list}>
        {state.scenes.map((scene, index) => <li key={scene.id} className={css.card} data-live={scene.id === state.live || undefined}>
          <button type="button" className={css.go} onClick={() => save({ live: scene.id })} aria-label={`Tampilkan ${scene.title}`}>
            {scene.id === state.live ? "TAMPIL" : `${index + 1}`}
          </button>
          <span className={css.info}>
            <span className={css.chip}>{KIND_LABEL[scene.kind]}{scene.kind === "video" && scene.loop ? " · berulang" : ""}</span>
            <strong>{scene.title}</strong>
            <span>{scene.kind === "album" || scene.kind === "qr" ? scene.source : scene.caption || (state.auto && !(scene.kind === "video" && !scene.loop) ? `${scene.seconds} detik` : "")}</span>
          </span>
          <span className={css.tools}>
            <button type="button" className={css.icon} onClick={() => move(index, -1)} disabled={index === 0} aria-label="Naikkan"><ArrowUp size={16} /></button>
            <button type="button" className={css.icon} onClick={() => move(index, 1)} disabled={index === state.scenes.length - 1} aria-label="Turunkan"><ArrowDown size={16} /></button>
            <button type="button" className={css.icon} onClick={() => remove(scene)} aria-label="Hapus"><Trash2 size={16} /></button>
          </span>
        </li>)}
      </ol>

      {adding ? <AddScene onDone={() => setAdding(false)} /> : <button type="button" className={css.button} onClick={() => setAdding(true)}><Plus size={16} aria-hidden />Tambah adegan</button>}
    </div>
  </main>;
}

function AddScene({ onDone }: { onDone: () => void }) {
  const [kind, setKind] = useState<SceneKind>("video");
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [source, setSource] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loop, setLoop] = useState(true);
  const [seconds, setSeconds] = useState(15);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const needsFile = kind === "video" || kind === "image";
  const add = async () => {
    if (!title.trim()) { setProblem("Isi nama adegan."); return; }
    if (needsFile && !file) { setProblem(kind === "video" ? "Pilih berkas video." : "Pilih gambar."); return; }
    if ((kind === "album" || kind === "qr") && !source.trim()) { setProblem("Isi alamatnya."); return; }
    setBusy(true);
    const stored = needsFile && file ? await saveFile(file) : source.trim();
    const state = readScreen();
    writeScreen({ ...state, scenes: [...state.scenes, { id: newId(), kind, title: title.trim(), caption: caption.trim(), source: stored, seconds, loop: kind === "video" ? loop : undefined }] });
    setBusy(false); onDone();
  };
  return <section className={css.form} aria-label="Tambah adegan">
    <h2>Tambah adegan</h2>
    <div className={css.kinds} role="group" aria-label="Jenis">
      {KINDS.map(item => <button key={item.kind} type="button" aria-pressed={kind === item.kind} onClick={() => { setKind(item.kind); setProblem(""); setSource(""); }}>{item.label}</button>)}
    </div>
    <label className={css.field}>Nama adegan (untuk operator)
      <input value={title} onChange={event => setTitle(event.target.value)} placeholder={kind === "video" ? "mis. Bumper pembuka" : kind === "qr" ? "mis. Kirim harapanmu" : "mis. Wishing Wall"} /></label>
    {needsFile && <label className={css.field}>{kind === "video" ? "Berkas video (MP4/WebM)" : "Berkas gambar"}
      <input type="file" accept={kind === "video" ? "video/mp4,video/webm" : "image/*"} onChange={event => setFile(event.target.files?.[0] ?? null)} /></label>}
    {kind === "video" && <label className={css.switch}><input type="checkbox" checked={loop} onChange={event => setLoop(event.target.checked)} />Putar berulang (mati: sekali lalu lanjut di mode otomatis)</label>}
    {kind === "album" && <>
      <div className={css.kinds}>{ALBUMS.map(album => <button key={album.address} type="button" aria-pressed={source === album.address} onClick={() => setSource(album.address)}>{album.label}</button>)}</div>
      <label className={css.field}>Alamat<input value={source} onChange={event => setSource(event.target.value)} placeholder="/up/ctl/wall" /></label>
    </>}
    {kind === "qr" && <label className={css.field}>Alamat yang dibuka QR<input value={source} onChange={event => setSource(event.target.value)} placeholder="/up/ctl atau https://..." /></label>}
    {(kind === "qr" || kind === "text") && <label className={css.field}>Teks kecil di bawah judul<textarea rows={2} value={caption} onChange={event => setCaption(event.target.value)} placeholder="mis. Scan dan tulis harapan Natalmu" /></label>}
    {!(kind === "video" && loop === false) && <label className={css.field}>Lama tampil di mode otomatis (detik)
      <input type="number" min={3} max={600} value={seconds} onChange={event => setSeconds(Math.max(3, Math.min(600, Number(event.target.value) || 15)))} /></label>}
    {problem && <p role="alert" style={{ margin: 0, color: "#b91c1c" }}>{problem}</p>}
    <div className={css.row}>
      <button type="button" className={css.primary} onClick={() => void add()} disabled={busy}>{busy ? "Menyimpan…" : "Simpan adegan"}</button>
      <button type="button" className={css.button} onClick={onDone}>Batal</button>
    </div>
  </section>;
}
