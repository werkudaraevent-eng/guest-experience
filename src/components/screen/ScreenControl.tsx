"use client";

import { ArrowDown, ArrowUp, Copy, ExternalLink, LoaderCircle, Plus, SkipForward, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { errorMessage } from "@/components/admin/shared/api";
import { SCENE_PICTURES_MOST, sceneKindLabels, type Scene, type SceneKind } from "@/lib/tv/event-screen";
import type { ScreenSource, ScreenView } from "./source";
import css from "./screen.module.css";

const KINDS: SceneKind[] = ["video", "image", "qr", "album", "text"];
const ALBUMS = [
  { address: "/up/ctl/wall", label: "Wishing Wall CTL" },
  { address: "/up/ctl-foto/wall", label: "Galeri foto CTL" },
];

/**
 * The operator's panel (15 Des 2026), phone first: the scenes in rundown order, a big button on each to put it on the screen
 * at once, Berikutnya to follow the rundown, an auto mode, and a form to add a scene.
 */
export function ScreenControl({ source, displayUrl, embedded = false, switcher }: {
  source: ScreenSource; displayUrl: string; embedded?: boolean;
  /** Other screens to jump to (Admin TV, 15 Des 2026): each link has its own scenes. */
  switcher?: { current: string; screens: { id: string; title: string; slug: string }[]; go: (id: string) => void; listHref: string };
}) {
  const [state, setState] = useState<ScreenView | null>(null);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => source.watch(setState), [source]);
  const act = async (work: () => Promise<void>, optimistic?: Partial<ScreenView>) => {
    if (optimistic) setState(current => current ? { ...current, ...optimistic } : current);
    setProblem("");
    try { await work(); } catch (cause) { setProblem(errorMessage(cause)); }
  };
  if (!state) return <main className={css.panel}><p className={css.empty}>Memuat layar…</p></main>;
  const live = state.scenes.find(scene => scene.id === state.live) ?? null;
  const move = (index: number, by: number) => {
    const ids = state.scenes.map(scene => scene.id);
    const [item] = ids.splice(index, 1);
    ids.splice(index + by, 0, item);
    void act(() => source.reorder(ids), { scenes: ids.map(id => state.scenes.find(scene => scene.id === id)!) });
  };
  const remove = (scene: Scene) => {
    if (!window.confirm(`Hapus adegan "${scene.title}"?`)) return;
    void act(() => source.remove(scene));
  };
  const copy = () => void navigator.clipboard?.writeText(displayUrl).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2000); });

  return <main className={css.panel} data-embedded={embedded || undefined}>
    <header className={css.bar}>
      {switcher && switcher.screens.length > 1
        ? <label className={css.switcher}><span className={css.srOnly}>Pilih layar</span>
          <select value={switcher.current} onChange={event => switcher.go(event.target.value)}>
            {switcher.screens.map(screen => <option key={screen.id} value={screen.id}>{screen.title} · /screen/{screen.slug}</option>)}
          </select></label>
        : <h1>{state.title}</h1>}
      {switcher && <a className={css.button} href={switcher.listHref}><Plus size={16} aria-hidden />Layar lain</a>}
      <button type="button" className={css.button} onClick={copy}><Copy size={16} aria-hidden />{copied ? "Tersalin" : "Salin alamat layar"}</button>
      <a className={css.button} href={displayUrl} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden />Buka layar</a>
    </header>
    <div className={css.body}>
      <section className={css.liveBox} aria-live="polite">
        <small>Sedang tampil</small>
        <strong>{live ? live.title : "Layar kosong"}</strong>
        <div className={css.liveActions}>
          <button type="button" className={css.primary} onClick={() => void act(() => source.next())} disabled={!state.scenes.length}><SkipForward size={16} aria-hidden />Berikutnya</button>
          <button type="button" className={css.button} onClick={() => void act(() => source.setLive(null), { live: null })} disabled={!live}><X size={16} aria-hidden />Kosongkan layar</button>
          <label className={css.switch} style={{ color: "#fff" }}>
            <input type="checkbox" checked={state.auto} onChange={event => { const auto = event.target.checked; void act(() => source.setAuto(auto), { auto }); }} />Otomatis berputar
          </label>
        </div>
      </section>
      {problem && <p role="alert" className={css.problem}>{problem}</p>}

      {state.scenes.length === 0 && !adding && <p className={css.empty}>Belum ada adegan. Tambah video bumper, QR, atau Wall sesuai rundown.</p>}
      <ol className={css.list}>
        {state.scenes.map((scene, index) => <li key={scene.id} className={css.card} data-live={scene.id === state.live || undefined}>
          <button type="button" className={css.go} onClick={() => void act(() => source.setLive(scene.id), { live: scene.id })} aria-label={`Tampilkan ${scene.title}`}>
            {scene.id === state.live ? "TAMPIL" : `${index + 1}`}
          </button>
          <span className={css.info}>
            <span className={css.chip}>{sceneKindLabels[scene.kind]}{scene.kind === "video" ? (scene.loop ? " · berulang" : " · sekali") : scene.kind === "image" && scene.files.length > 1 ? ` · ${scene.files.length} slide` : ""}</span>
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

      {adding ? <AddScene source={source} onDone={() => setAdding(false)} /> : <button type="button" className={css.button} onClick={() => setAdding(true)}><Plus size={16} aria-hidden />Tambah adegan</button>}
    </div>
  </main>;
}

function AddScene({ source, onDone }: { source: ScreenSource; onDone: () => void }) {
  const [kind, setKind] = useState<SceneKind>("video");
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [address, setAddress] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [loop, setLoop] = useState(true);
  const [seconds, setSeconds] = useState(15);
  const [sending, setSending] = useState<number | null>(null);
  const [problem, setProblem] = useState("");
  const needsFile = kind === "video" || kind === "image";
  const add = async () => {
    if (!title.trim()) { setProblem("Isi nama adegan."); return; }
    if (needsFile && !files.length) { setProblem(kind === "video" ? "Pilih berkas video." : "Pilih gambar."); return; }
    if (kind === "image" && files.length > SCENE_PICTURES_MOST) { setProblem(`Paling banyak ${SCENE_PICTURES_MOST} gambar.`); return; }
    if ((kind === "album" || kind === "qr") && !address.trim()) { setProblem("Isi alamatnya."); return; }
    setSending(0); setProblem("");
    try {
      await source.add({
        kind, title: title.trim(), caption: caption.trim(), source: needsFile ? "" : address.trim(), seconds, loop: kind === "video" ? loop : true,
        files: needsFile ? files.map(file => ({ mime: file.type as "video/mp4", size: file.size })) : [],
      }, needsFile ? files : [], share => setSending(share));
      onDone();
    } catch (cause) { setProblem(errorMessage(cause)); }
    finally { setSending(null); }
  };
  return <section className={css.form} aria-label="Tambah adegan">
    <h2>Tambah adegan</h2>
    <div className={css.kinds} role="group" aria-label="Jenis">
      {KINDS.map(item => <button key={item} type="button" aria-pressed={kind === item} onClick={() => { setKind(item); setProblem(""); setAddress(""); setFiles([]); }}>{sceneKindLabels[item]}</button>)}
    </div>
    <label className={css.field}>Nama adegan (untuk operator)
      <input value={title} maxLength={80} onChange={event => setTitle(event.target.value)} placeholder={kind === "video" ? "mis. Bumper pembuka" : kind === "qr" ? "mis. Kirim harapanmu" : "mis. Wishing Wall"} /></label>
    {needsFile && <label className={css.field}>{kind === "video" ? "Berkas video (MP4/WebM, maks 200 MB)" : `Gambar (JPG/PNG/WebP), boleh pilih banyak sekaligus, maks ${SCENE_PICTURES_MOST}`}
      <input type="file" multiple={kind === "image"} accept={kind === "video" ? "video/mp4,video/webm" : "image/jpeg,image/png,image/webp"} onChange={event => setFiles(Array.from(event.target.files ?? []))} /></label>}
    {kind === "image" && files.length > 1 && <p className={css.progress}>{files.length} gambar dipilih: berganti otomatis seperti slideshow.</p>}
    {kind === "video" && <label className={css.switch}><input type="checkbox" checked={loop} onChange={event => setLoop(event.target.checked)} />Putar berulang (mati: sekali lalu lanjut di mode otomatis)</label>}
    {kind === "album" && <>
      <div className={css.kinds}>{ALBUMS.map(album => <button key={album.address} type="button" aria-pressed={address === album.address} onClick={() => setAddress(album.address)}>{album.label}</button>)}</div>
      <label className={css.field}>Alamat<input value={address} onChange={event => setAddress(event.target.value)} placeholder="/up/ctl/wall" /></label>
    </>}
    {kind === "qr" && <label className={css.field}>Alamat yang dibuka QR<input value={address} onChange={event => setAddress(event.target.value)} placeholder="/up/ctl atau https://..." /></label>}
    {(kind === "qr" || kind === "text") && <label className={css.field}>Teks kecil di bawah judul<textarea rows={2} maxLength={200} value={caption} onChange={event => setCaption(event.target.value)} placeholder="mis. Scan dan tulis harapan Natalmu" /></label>}
    {!(kind === "video" && !loop) && <label className={css.field}>{kind === "image" ? "Lama tiap gambar (detik)" : "Lama tampil di mode otomatis (detik)"}
      <input type="number" min={3} max={600} value={seconds} onChange={event => setSeconds(Math.max(3, Math.min(600, Number(event.target.value) || 15)))} /></label>}
    {sending !== null && files.length > 0 && <p className={css.progress}>Mengunggah… {Math.round(sending * 100)}%</p>}
    {problem && <p role="alert" className={css.problem}>{problem}</p>}
    <div className={css.row}>
      <button type="button" className={css.primary} onClick={() => void add()} disabled={sending !== null}>{sending !== null ? <><LoaderCircle size={16} aria-hidden />Menyimpan…</> : "Simpan adegan"}</button>
      <button type="button" className={css.button} onClick={onDone} disabled={sending !== null}>Batal</button>
    </div>
  </section>;
}
