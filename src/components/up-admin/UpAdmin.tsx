"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Copy, Download, Eye, EyeOff, ImageIcon, KeyRound, Link2, LoaderCircle, Monitor, Plus, QrCode, RefreshCw, Save, Trash2, Tv, X } from "lucide-react";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { upAlbumPath, upApi, upWallPath } from "@/lib/routes";
import { albumModeLabels, albumNameLabels, albumModes, albumNames, slugProblem, type Album, type AlbumMode, type AlbumNames } from "@/lib/up/album";
import css from "./up-admin.module.css";

type Item = {
  id: string; hidden: boolean; name: string; showName: boolean; message: string; createdAt: string; onTv: boolean;
  thumb: string | null; large: string | null;
};
type Draft = {
  slug: string; title: string; tagline: string; mode: AlbumMode; active: boolean; pin: string; pinMode: "keep" | "open" | "set";
  toTv: boolean; signTitle: string; signLine: string; names: AlbumNames; maxItems: number;
};
const blank: Draft = { slug: "", title: "", tagline: "", mode: "wish", active: true, pin: "", pinMode: "open", toTv: false, signTitle: "", signLine: "", names: "choice", maxItems: 2000 };
const draftOf = (album: Album): Draft => ({
  slug: album.slug, title: album.title, tagline: album.tagline, mode: album.mode, active: album.active, pin: "", pinMode: album.hasPin ? "keep" : "open",
  toTv: album.toTv, signTitle: album.signTitle, signLine: album.signLine, names: album.names, maxItems: album.maxItems,
});
const when = (iso: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(iso));

/**
 * Admin Unggah foto (10 Dec 2026): every album in one list; one opens beside it with its settings (address, open or PIN, wishes
 * or photos only, TV and its signature, names) and everything sent to it, newest first, to hide at once, send to the TV, download
 * or remove. The list of items refreshes by itself while an album is open, for the night of the event.
 */
export function UpAdmin({ initial, origin }: { initial: Album[] | null; origin: string }) {
  const [albums, setAlbums] = useState<Album[] | null>(initial);
  const [openId, setOpenId] = useState<string | "new" | null>(initial?.[0]?.id ?? null);
  const open = openId === "new" ? null : albums?.find(album => album.id === openId) ?? null;

  if (albums === null) return <section className={css.page}>
    <Head onNew={null} />
    <p className={css.notice} role="status">Unggah foto menunggu migrasi <code>up/202612100002_up_albums.sql</code>. Setelah dijalankan, album CTL (/up/ctl) langsung tersedia.</p>
  </section>;

  return <section className={css.page}>
    <Head onNew={() => setOpenId("new")} />
    <div className={css.layout}>
      <ul className={css.list} aria-label="Album">
        {albums.length === 0 && <li className={css.empty}>Belum ada album. Buat album pertama, lalu bagikan alamatnya.</li>}
        {albums.map(album => <li key={album.id}>
          <button type="button" className={css.albumRow} data-on={album.id === openId || undefined} onClick={() => setOpenId(album.id)}>
            <span className={css.albumTitle}>{album.title}</span>
            <span className={css.albumPath}>{upAlbumPath(album.slug)}</span>
            <span className={css.chips}>
              <span className={css.chip} data-tone={album.active ? "ok" : "off"}>{album.active ? "Dibuka" : "Ditutup"}</span>
              <span className={css.chip}>{album.hasPin ? "PIN" : "Terbuka"}</span>
              {album.toTv && <span className={css.chip} data-tone="tv">TV</span>}
              <span className={css.chip}>{album.used} kiriman</span>
            </span>
          </button>
        </li>)}
      </ul>
      <div className={css.panel}>
        {openId === "new"
          ? <Settings key="new" album={null} origin={origin} onSaved={album => { setAlbums(list => [album, ...(list ?? [])]); setOpenId(album.id); }} onClose={() => setOpenId(albums[0]?.id ?? null)} />
          : open ? <>
            <Settings key={open.id} album={open} origin={origin}
              onSaved={album => setAlbums(list => (list ?? []).map(item => item.id === album.id ? album : item))}
              onDeleted={() => { setAlbums(list => (list ?? []).filter(item => item.id !== open.id)); setOpenId(null); }} />
            <Items key={`items-${open.id}`} album={open} />
          </>
          : <p className={css.empty}>Pilih album di kiri, atau buat album baru.</p>}
      </div>
    </div>
  </section>;
}

function Head({ onNew }: { onNew: (() => void) | null }) {
  return <header className={css.head}>
    <div>
      <p className={css.eyebrow}>Admin</p>
      <h1 className={css.title}>Unggah foto</h1>
      <p className={css.lead}>Satu tempat untuk semua unggahan dari lapangan. Tiap album punya alamat pendek; bagikan alamat atau QR-nya.</p>
    </div>
    {onNew && <button type="button" className={css.primary} onClick={onNew}><Plus size={18} aria-hidden />Album baru</button>}
  </header>;
}

function Settings({ album, origin, onSaved, onClose, onDeleted }: { album: Album | null; origin: string; onSaved: (album: Album) => void; onClose?: () => void; onDeleted?: () => void }) {
  const [draft, setDraft] = useState<Draft>(album ? draftOf(album) : blank);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [qr, setQr] = useState("");
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft(current => ({ ...current, [key]: value }));
  const address = album ? `${origin}${upAlbumPath(album.slug)}` : "";
  const wall = album ? `${origin}${upWallPath(album.slug)}` : "";
  useEffect(() => {
    if (!address) return;
    let live = true;
    void QRCode.toDataURL(address, { width: 1024, margin: 2, color: { dark: "#2a0710", light: "#ffffff" } }).then(url => { if (live) setQr(url); });
    return () => { live = false; };
  }, [address]);

  const slugIssue = draft.slug ? slugProblem(draft.slug) : null;
  const save = async () => {
    if (!draft.title.trim()) { setNote({ tone: "error", text: "Isi judul album." }); return; }
    if (slugIssue || !draft.slug) { setNote({ tone: "error", text: slugIssue ?? "Isi alamat album." }); return; }
    if (draft.pinMode === "set" && !/^\d{4,8}$/.test(draft.pin)) { setNote({ tone: "error", text: "PIN 4 sampai 8 angka." }); return; }
    setBusy(true); setNote(null);
    const body = {
      slug: draft.slug, title: draft.title, tagline: draft.tagline, mode: draft.mode, active: draft.active, toTv: draft.toTv,
      signTitle: draft.signTitle, signLine: draft.signLine, names: draft.names, maxItems: draft.maxItems,
      ...(draft.pinMode === "set" ? { pin: draft.pin } : draft.pinMode === "open" ? { pin: "" } : {}),
    };
    try {
      const saved = album
        ? (await adminRequest<Album>(upApi.adminAlbum(album.id), { method: "PATCH", body: JSON.stringify(body) })).data!
        : (await adminRequest<Album>(upApi.adminAlbums, { method: "POST", body: JSON.stringify(body) })).data!;
      onSaved(saved);
      setDraft(current => ({ ...current, pin: "", pinMode: saved.hasPin ? "keep" : "open" }));
      setNote({ tone: "ok", text: album ? "Pengaturan disimpan." : "Album dibuat." });
    } catch (cause) { setNote({ tone: "error", text: errorMessage(cause) }); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    if (!album || !onDeleted) return;
    if (!window.confirm(`Hapus album "${album.title}" beserta ${album.used} kiriman dan semua fotonya? Ini tidak bisa dibatalkan.`)) return;
    setBusy(true);
    try { await adminRequest(upApi.adminAlbum(album.id), { method: "DELETE" }); onDeleted(); }
    catch (cause) { setNote({ tone: "error", text: errorMessage(cause) }); setBusy(false); }
  };
  const copy = (text: string) => { void navigator.clipboard?.writeText(text).then(() => setNote({ tone: "ok", text: "Alamat disalin." })); };

  return <section className={css.card} aria-label={album ? `Pengaturan ${album.title}` : "Album baru"}>
    <div className={css.cardHead}>
      <h2>{album ? album.title : "Album baru"}</h2>
      {onClose && <button type="button" className={css.iconButton} onClick={onClose} aria-label="Tutup"><X size={18} aria-hidden /></button>}
    </div>

    {album && <div className={css.share}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a QR made here */}
      {qr && <img src={qr} alt={`QR ${address}`} className={css.qr} />}
      <div className={css.shareText}>
        <p className={css.shareLine}><Link2 size={16} aria-hidden /><a href={upAlbumPath(album.slug)} target="_blank" rel="noreferrer">{address.replace(/^https?:\/\//, "")}</a>
          <button type="button" className={css.iconButton} onClick={() => copy(address)} aria-label="Salin alamat"><Copy size={16} aria-hidden /></button></p>
        {album.mode === "wish" && <p className={css.shareLine}><Monitor size={16} aria-hidden /><a href={upWallPath(album.slug)} target="_blank" rel="noreferrer">{wall.replace(/^https?:\/\//, "")}</a>
          <button type="button" className={css.iconButton} onClick={() => copy(wall)} aria-label="Salin alamat Wall"><Copy size={16} aria-hidden /></button></p>}
        <div className={css.actions}>
          {qr && <a className={css.secondary} href={qr} download={`qr-${album.slug}.png`}><QrCode size={16} aria-hidden />Unduh QR</a>}
          {album.mode === "wish" && <a className={css.secondary} href={upWallPath(album.slug)} target="_blank" rel="noreferrer"><Monitor size={16} aria-hidden />Buka Wall</a>}
        </div>
      </div>
    </div>}

    <form className={css.form} onSubmit={event => { event.preventDefault(); void save(); }} noValidate>
      <label className={css.field}><span>Judul</span>
        <input value={draft.title} maxLength={80} onChange={event => set("title", event.target.value)} placeholder="mis. A Thousand Wishes" /></label>
      <label className={css.field}><span>Baris kedua</span>
        <input value={draft.tagline} maxLength={80} onChange={event => set("tagline", event.target.value)} placeholder="mis. One Christmas, One Light" /></label>
      <label className={css.field}><span>Alamat</span>
        <span className={css.prefixed}><span>/up/</span><input value={draft.slug} maxLength={32} onChange={event => set("slug", event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} placeholder="ctl" /></span>
        {slugIssue ? <small className={css.error}>{slugIssue}</small> : album && draft.slug !== album.slug ? <small>Alamat lama berhenti bekerja. QR yang sudah dicetak ikut tidak berlaku.</small> : null}</label>
      <label className={css.field}><span>Jenis</span>
        <select value={draft.mode} onChange={event => set("mode", event.target.value as AlbumMode)}>
          {albumModes.map(mode => <option key={mode} value={mode}>{albumModeLabels[mode]}</option>)}
        </select></label>
      <fieldset className={css.field}><legend>Akses</legend>
        <span className={css.segment}>
          <label><input type="radio" checked={draft.pinMode === "open"} onChange={() => set("pinMode", "open")} />Terbuka untuk umum</label>
          {album?.hasPin && <label><input type="radio" checked={draft.pinMode === "keep"} onChange={() => set("pinMode", "keep")} />PIN tetap</label>}
          <label><input type="radio" checked={draft.pinMode === "set"} onChange={() => set("pinMode", "set")} />{album?.hasPin ? "PIN baru" : "Pakai PIN"}</label>
        </span>
        {draft.pinMode === "set" && <span className={css.prefixed}><span><KeyRound size={16} aria-hidden /></span>
          <input value={draft.pin} inputMode="numeric" maxLength={8} onChange={event => set("pin", event.target.value.replace(/\D/g, ""))} placeholder="4 sampai 8 angka" aria-label="PIN" /></span>}
      </fieldset>
      {draft.mode === "wish" && <label className={css.field}><span>Nama pengirim di layar</span>
        <select value={draft.names} onChange={event => set("names", event.target.value as AlbumNames)}>
          {albumNames.map(names => <option key={names} value={names}>{albumNameLabels[names]}</option>)}
        </select></label>}
      <label className={css.switch}><input type="checkbox" checked={draft.toTv} onChange={event => set("toTv", event.target.checked)} />
        <span><strong>Foto langsung ke TV kantor</strong><small>Tampil di tayangan &ldquo;Foto acara&rdquo; begitu terkirim.</small></span></label>
      <div className={css.twin}>
        <label className={css.field}><span>Signature di foto TV</span>
          <input value={draft.signTitle} maxLength={40} onChange={event => set("signTitle", event.target.value)} placeholder="mis. A Thousand Wishes" /></label>
        <label className={css.field}><span>Baris signature</span>
          <input value={draft.signLine} maxLength={40} onChange={event => set("signLine", event.target.value)} placeholder="mis. Christmas Tree Lighting 2026" /></label>
      </div>
      <div className={css.twin}>
        <label className={css.field}><span>Batas kiriman</span>
          <input type="number" min={1} max={5000} value={draft.maxItems} onChange={event => set("maxItems", Math.max(1, Math.min(5000, Number(event.target.value) || 1)))} /></label>
        <label className={css.switch}><input type="checkbox" checked={draft.active} onChange={event => set("active", event.target.checked)} />
          <span><strong>Album dibuka</strong><small>Matikan untuk berhenti menerima kiriman.</small></span></label>
      </div>
      {note && <p className={note.tone === "ok" ? css.ok : css.error} role={note.tone === "ok" ? "status" : "alert"}>{note.text}</p>}
      <div className={css.actions}>
        <button type="submit" className={css.primary} disabled={busy}>{busy ? <LoaderCircle size={18} className={css.spin} aria-hidden /> : <Save size={18} aria-hidden />}{album ? "Simpan" : "Buat album"}</button>
        {album && onDeleted && <button type="button" className={css.danger} onClick={() => void remove()} disabled={busy}><Trash2 size={16} aria-hidden />Hapus album</button>}
      </div>
    </form>
  </section>;
}

function Items({ album }: { album: Album }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [problem, setProblem] = useState("");
  const [filter, setFilter] = useState<"all" | "shown" | "hidden">("all");
  const load = useCallback(async () => {
    try { setItems((await adminRequest<Item[]>(upApi.adminItems(album.id))).data ?? []); setProblem(""); }
    catch (cause) { setProblem(errorMessage(cause)); }
  }, [album.id]);
  // While the album is open the list keeps up by itself: on the night, a wish to hide shows within seconds.
  useEffect(() => {
    const first = window.setTimeout(() => { void load(); }, 0);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void load(); }, 10_000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [load]);
  const change = async (item: Item, patch: { hidden?: boolean; onTv?: boolean }) => {
    setItems(list => list?.map(other => other.id === item.id ? { ...other, ...patch } : other) ?? null);
    try { await adminRequest(upApi.adminItem(album.id, item.id), { method: "PATCH", body: JSON.stringify(patch) }); }
    catch (cause) { setProblem(errorMessage(cause)); void load(); }
  };
  const remove = async (item: Item) => {
    if (!window.confirm("Hapus kiriman ini beserta fotonya? Ini tidak bisa dibatalkan.")) return;
    setItems(list => list?.filter(other => other.id !== item.id) ?? null);
    try { await adminRequest(upApi.adminItem(album.id, item.id), { method: "DELETE" }); }
    catch (cause) { setProblem(errorMessage(cause)); void load(); }
  };
  const shown = useMemo(() => (items ?? []).filter(item => filter === "all" || (filter === "hidden") === item.hidden), [items, filter]);
  const hiddenCount = (items ?? []).filter(item => item.hidden).length;

  return <section className={css.card} aria-label="Kiriman">
    <div className={css.cardHead}>
      <h2>Kiriman {items && <span className={css.count}>{items.length}</span>}</h2>
      <span className={css.actions}>
        <span className={css.segment}>
          {(["all", "shown", "hidden"] as const).map(key => <label key={key}><input type="radio" checked={filter === key} onChange={() => setFilter(key)} />
            {key === "all" ? "Semua" : key === "shown" ? "Tampil" : `Disembunyikan${hiddenCount ? ` (${hiddenCount})` : ""}`}</label>)}
        </span>
        <button type="button" className={css.iconButton} onClick={() => void load()} aria-label="Muat ulang"><RefreshCw size={16} aria-hidden /></button>
      </span>
    </div>
    {problem && <p className={css.error} role="alert">{problem}</p>}
    {items === null ? <div className={css.grid} aria-busy="true">{Array.from({ length: 6 }, (_, index) => <span key={index} className={css.skeleton} />)}</div>
      : shown.length === 0 ? <p className={css.empty}>{items.length === 0 ? "Belum ada kiriman. Begitu ada yang mengirim, muncul di sini dalam beberapa detik." : "Tidak ada kiriman di pilihan ini."}</p>
      : <ul className={css.grid}>{shown.map(item => <li key={item.id} className={css.item} data-hidden={item.hidden || undefined}>
        {item.thumb
          // eslint-disable-next-line @next/next/no-img-element -- a sent photo
          ? <a href={item.large ?? item.thumb} target="_blank" rel="noreferrer" className={css.thumb}><img src={item.thumb} alt="" loading="lazy" /></a>
          : <span className={css.thumb} data-text><ImageIcon size={20} aria-hidden /></span>}
        <div className={css.itemText}>
          {item.message && <p className={css.message}>{item.message}</p>}
          <p className={css.meta}>{item.name || "Tanpa nama"}{item.name && !item.showName ? " · nama disembunyikan" : ""} · {when(item.createdAt)}</p>
          <span className={css.chips}>
            {item.hidden && <span className={css.chip} data-tone="off">Disembunyikan</span>}
            {item.onTv && !item.hidden && <span className={css.chip} data-tone="tv">Di TV</span>}
          </span>
        </div>
        <div className={css.itemActions}>
          <button type="button" className={css.small} onClick={() => void change(item, { hidden: !item.hidden })}>
            {item.hidden ? <><Eye size={15} aria-hidden />Tampilkan</> : <><EyeOff size={15} aria-hidden />Sembunyikan</>}</button>
          {item.thumb && <button type="button" className={css.small} onClick={() => void change(item, { onTv: !item.onTv })}>
            <Tv size={15} aria-hidden />{item.onTv ? "Turunkan dari TV" : "Ke TV"}</button>}
          {item.thumb && <a className={css.small} href={upApi.adminDownload(album.id, item.id)}><Download size={15} aria-hidden />Asli</a>}
          <button type="button" className={css.smallDanger} onClick={() => void remove(item)} aria-label="Hapus kiriman"><Trash2 size={15} aria-hidden /></button>
        </div>
      </li>)}</ul>}
  </section>;
}
