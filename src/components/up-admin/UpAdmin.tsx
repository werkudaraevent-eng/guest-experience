"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import QRCode from "qrcode";
import {
  Check, ChevronLeft, ChevronRight, Copy, Download, ExternalLink, Eye, EyeOff, Images, KeyRound, LoaderCircle, Monitor, Plus, QrCode, Quote,
  RefreshCw, Save, Search, Settings2, Share2, SquareCheck, Trash2, Tv, Upload, X,
} from "lucide-react";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { portraitPath } from "@/lib/portrait";
import { upAlbumPath, upApi, upWallPath } from "@/lib/routes";
import {
  albumModeLabels, albumNameLabels, albumModes, albumNames, FEEDBACK_FACES, feedbackOpen, feedbackScales, slugProblem, WISH_MESSAGE_MOST, WISH_WORDS_MOST,
  wallShowLabels, wallShows, type Album, type AlbumMode, type AlbumNames, type Feedback, type WallShow,
} from "@/lib/up/album";
import css from "./up-admin.module.css";

export type UpItem = Item;
type Item = {
  id: string; hidden: boolean; name: string; showName: boolean; message: string; createdAt: string; onTv: boolean;
  thumb: string | null; large: string | null;
  /** The answers to the feedback questions under the wish, or null. */
  feedback?: Feedback | null;
};
type Draft = {
  slug: string; title: string; tagline: string; mode: AlbumMode; active: boolean; pin: string; pinMode: "keep" | "open" | "set";
  toTv: boolean; signTitle: string; signLine: string; names: AlbumNames; maxItems: number;
  /** The wall's wishes time as the field shows it (WIB, "2026-12-11T18:00"); "" for at once. */
  wishesAt: string; wallAlbumId: string;
  /** The word limit of a wish, as typed ("" = none). */
  wishWords: string;
  wallShow: WallShow;
};
type Tab = "kiriman" | "bagikan" | "pengaturan";
type Filter = "all" | "shown" | "hidden" | "tv";
type Patch = { hidden?: boolean; onTv?: boolean };

const blank: Draft = { slug: "", title: "", tagline: "", mode: "wish", active: true, pin: "", pinMode: "open", toTv: false, signTitle: "", signLine: "", names: "choice", maxItems: 2000, wishesAt: "", wallAlbumId: "", wishWords: "", wallShow: "auto" };
/** An instant as a WIB date-time field shows it, and back (WIB has no summer time: always +07:00). */
const toLocal = (iso: string | null | undefined) => iso ? new Date(Date.parse(iso) + 7 * 3600_000).toISOString().slice(0, 16) : "";
const fromLocal = (local: string) => local ? `${local}:00+07:00` : null;
const draftOf = (album: Album): Draft => ({
  slug: album.slug, title: album.title, tagline: album.tagline, mode: album.mode, active: album.active, pin: "", pinMode: album.hasPin ? "keep" : "open",
  toTv: album.toTv, signTitle: album.signTitle, signLine: album.signLine, names: album.names, maxItems: album.maxItems,
  wishesAt: toLocal(album.wishesAt), wallAlbumId: album.wallAlbumId ?? "", wishWords: album.wishWords ? String(album.wishWords) : "", wallShow: album.wallShow ?? "auto",
});
const when = (iso: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(iso));
const bare = (url: string) => url.replace(/^https?:\/\//, "");

/**
 * Admin Unggah foto (10 Dec 2026, redone the same day): photo-first. The albums down the side as cards with their newest photo;
 * the open album in three tabs: Kiriman (a live grid of everything sent, big photos, select many to hide or send to the TV at
 * once, a viewer to go through them), Bagikan (QR and addresses for the field) and Pengaturan. Given on its own grant (galeri).
 */
export function UpAdmin({ initial, origin, demo }: { initial: Album[] | null; origin: string; demo?: Record<string, Item[]> }) {
  const [albums, setAlbums] = useState<Album[] | null>(initial);
  const [openId, setOpenId] = useState<string | "new" | null>(initial?.[0]?.id ?? null);
  const [tab, setTab] = useState<Tab>("kiriman");
  const open = openId === "new" ? null : albums?.find(album => album.id === openId) ?? null;
  const pick = (id: string | "new") => { setOpenId(id); setTab(id === "new" ? "pengaturan" : "kiriman"); };

  if (albums === null) return <section className={css.page}>
    <Head onNew={null} />
    <p className={css.notice} role="status">Unggah foto menunggu migrasi <code>up/202612100002_up_albums.sql</code>. Setelah dijalankan, album CTL (/up/ctl) langsung tersedia.</p>
  </section>;

  return <section className={css.page}>
    <Head onNew={() => pick("new")} />
    <div className={css.layout}>
      <nav className={css.rail} aria-label="Album">
        {albums.length === 0 && openId !== "new" && <div className={css.railEmpty}>
          <Images size={28} aria-hidden />
          <p>Belum ada album. Buat satu untuk acara berikutnya, lalu bagikan QR-nya.</p>
          <button type="button" className={css.primary} onClick={() => pick("new")}><Plus size={18} aria-hidden />Album pertama</button>
        </div>}
        <ul className={css.albumList}>
          {albums.map(album => <li key={album.id}>
            <button type="button" className={css.albumCard} aria-current={album.id === openId || undefined} onClick={() => pick(album.id)}>
              <span className={css.cover} data-mode={album.mode}>
                {album.cover
                  // eslint-disable-next-line @next/next/no-img-element -- the album's newest photo
                  ? <img src={album.cover} alt="" loading="lazy" />
                  : album.mode === "wish" ? <Quote size={26} aria-hidden /> : <Images size={26} aria-hidden />}
                <span className={css.coverCount}>{album.used}</span>
              </span>
              <span className={css.albumText}>
                <span className={css.albumTitle}>{album.title}</span>
                <span className={css.albumPath}>/up/{album.slug}</span>
                <span className={css.chips}>
                  <span className={css.chip} data-tone={album.active ? "ok" : "off"}>{album.active ? "Dibuka" : "Ditutup"}</span>
                  {album.hasPin && <span className={css.chip}>PIN</span>}
                  {album.toTv && <span className={css.chip} data-tone="tv">TV</span>}
                  {album.mode === "wish" && album.wishesAt && <span className={css.chip}>Harapan {new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(album.wishesAt)).replace(":", ".")}</span>}
                </span>
              </span>
            </button>
          </li>)}
        </ul>
      </nav>

      <div className={css.panel}>
        {openId === "new"
          ? <section className={css.card} aria-label="Album baru">
            <div className={css.cardHead}><h2>Album baru</h2>
              <button type="button" className={css.iconButton} onClick={() => setOpenId(albums[0]?.id ?? null)} aria-label="Batal"><X size={18} aria-hidden /></button></div>
            <Settings album={null} photoAlbums={albums.filter(item => item.mode === "photo")} demo={Boolean(demo)} onSaved={album => { setAlbums(list => [album, ...(list ?? [])]); setOpenId(album.id); setTab("bagikan"); }} />
          </section>
          : open ? <>
            <header className={css.albumHead}>
              <div className={css.albumHeadText}>
                <p className={css.eyebrow}>{albumModeLabels[open.mode]}</p>
                <h2>{open.title}</h2>
                <p className={css.albumHeadMeta}>
                  <span className={css.dot} data-on={open.active || undefined} aria-hidden />{open.active ? "Menerima kiriman" : "Ditutup"} · {open.hasPin ? "Pakai PIN" : "Terbuka untuk umum"} · {open.used} kiriman
                </p>
              </div>
              <div className={css.actions}>
                <a className={css.secondary} href={upAlbumPath(open.slug)} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden />Halaman HP</a>
                {open.mode === "wish" && <a className={css.secondary} href={upWallPath(open.slug)} target="_blank" rel="noreferrer"><Monitor size={16} aria-hidden />Wishing Wall</a>}
              </div>
            </header>
            {open.mode === "wish" && <WallControl key={`control-${open.id}`} album={open} demo={Boolean(demo)}
              onSaved={patch => setAlbums(list => (list ?? []).map(item => item.id === open.id ? { ...item, ...patch } : item))} />}
            <div className={css.tabs} role="tablist" aria-label="Bagian album">
              {([["kiriman", "Kiriman", Images], ["bagikan", "Bagikan", Share2], ["pengaturan", "Pengaturan", Settings2]] as const).map(([key, label, Icon]) =>
                <button key={key} type="button" role="tab" aria-selected={tab === key} className={css.tab} onClick={() => setTab(key)}>
                  <Icon size={17} aria-hidden />{label}{key === "kiriman" && <span className={css.tabCount}>{open.used}</span>}
                </button>)}
            </div>
            {tab === "kiriman" && <Items key={`items-${open.id}`} album={open} demo={demo?.[open.id]} onCount={used => setAlbums(list => (list ?? []).map(item => item.id === open.id && item.used !== used ? { ...item, used } : item))} />}
            {tab === "bagikan" && <Share key={`share-${open.id}`} album={open} origin={origin} />}
            {tab === "pengaturan" && <section className={css.card} aria-label={`Pengaturan ${open.title}`}>
              <Settings key={open.id} album={open} photoAlbums={albums.filter(item => item.mode === "photo" && item.id !== open.id)} demo={Boolean(demo)}
                onSaved={album => setAlbums(list => (list ?? []).map(item => item.id === album.id ? { ...album, cover: item.cover } : item))}
                onDeleted={() => { setAlbums(list => (list ?? []).filter(item => item.id !== open.id)); setOpenId(null); }} />
            </section>}
          </>
          : <div className={css.empty}><Images size={28} aria-hidden /><p>Pilih album di samping, atau buat album baru.</p></div>}
      </div>
    </div>
  </section>;
}

function Head({ onNew }: { onNew: (() => void) | null }) {
  return <header className={css.head}>
    <div>
      <p className={css.eyebrow}>Admin</p>
      <h1 className={css.title}>Unggah foto</h1>
      <p className={css.lead}>Semua foto dan harapan dari lapangan di satu tempat. Tiap album punya alamat pendek dan QR sendiri.</p>
    </div>
    {onNew && <button type="button" className={css.primary} onClick={onNew}><Plus size={18} aria-hidden />Album baru</button>}
  </header>;
}

/* ---------- Bagikan ---------- */

function Share({ album, origin }: { album: Album; origin: string }) {
  const address = `${origin}${upAlbumPath(album.slug)}`;
  const wall = `${origin}${upWallPath(album.slug)}`;
  const upright = `${origin}${portraitPath(upWallPath(album.slug))}`;
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState("");
  useEffect(() => {
    let live = true;
    void QRCode.toDataURL(address, { width: 1024, margin: 2, color: { dark: "#1f2937", light: "#ffffff" } }).then(url => { if (live) setQr(url); });
    return () => { live = false; };
  }, [address]);
  const copy = (text: string, what: string) => { void navigator.clipboard?.writeText(text).then(() => { setCopied(what); window.setTimeout(() => setCopied(""), 2000); }); };
  return <section className={css.shareGrid} aria-label="Bagikan album">
    <div className={`${css.card} ${css.qrCard}`}>
      <div className={css.qrBox}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a QR made here */}
        {qr ? <img src={qr} alt={`QR untuk ${bare(address)}`} className={css.qr} /> : <span className={css.qrSkeleton} aria-hidden />}
      </div>
      <p className={css.qrCaption}>Scan untuk {album.mode === "wish" ? "mengirim harapan dan foto" : "mengunggah foto"}</p>
      {qr && <a className={css.primary} href={qr} download={`qr-${album.slug}.png`}><QrCode size={18} aria-hidden />Unduh QR (PNG)</a>}
    </div>
    <div className={css.card}>
      <h3 className={css.h3}>Alamat</h3>
      <LinkRow icon={<ExternalLink size={18} aria-hidden />} label="Halaman HP" url={address} copied={copied === "hp"} onCopy={() => copy(address, "hp")} />
      <LinkRow icon={<Monitor size={18} aria-hidden />} label={album.mode === "wish" ? "Wishing Wall (layar utama)" : "Galeri foto di layar (foto bergantian)"} url={wall} copied={copied === "wall"} onCopy={() => copy(wall, "wall")} />
      <LinkRow icon={<Monitor size={18} aria-hidden />} label={album.mode === "wish" ? "Wishing Wall untuk TV tegak (gambar diputar)" : "Galeri foto untuk TV tegak (gambar diputar)"} url={upright} copied={copied === "upright"} onCopy={() => copy(upright, "upright")} />
      <h3 className={css.h3}>Di lapangan</h3>
      <ul className={css.tips}>
        <li>Cetak QR dan taruh di meja atau pos foto. HP tamu langsung terbuka, tanpa aplikasi dan tanpa login.</li>
        {album.mode === "wish" && <li>Buka Wishing Wall di laptop yang terhubung ke layar utama, lalu tekan tombol kecil di pojok kanan bawah (atau F) untuk layar penuh.</li>}
        {album.mode === "photo" && <li>Galeri foto di layar memutar foto album ini satu per satu, foto baru masuk dalam 15 detik, dengan QR unggah di pojok.</li>}
        <li>TV yang dipasang berdiri: kalau TV-nya sudah diatur tegak, pakai alamat biasa. Kalau gambarnya masih mendatar, pakai alamat &ldquo;TV tegak&rdquo;; terbalik, tekan tombol putar di pojok.</li>
        {album.hasPin && <li>Album ini pakai PIN. Bagikan PIN hanya ke orang yang boleh mengirim.</li>}
        <li>Kiriman yang tidak pantas bisa disembunyikan dari tab Kiriman; langsung hilang dari layar dan TV.</li>
      </ul>
    </div>
  </section>;
}

function LinkRow({ icon, label, url, copied, onCopy }: { icon: ReactNode; label: string; url: string; copied: boolean; onCopy: () => void }) {
  return <div className={css.linkRow}>
    <span className={css.linkIcon}>{icon}</span>
    <span className={css.linkText}><span className={css.linkLabel}>{label}</span><a href={url} target="_blank" rel="noreferrer">{bare(url)}</a></span>
    <button type="button" className={css.secondary} onClick={onCopy}>{copied ? <><Check size={16} aria-hidden />Disalin</> : <><Copy size={16} aria-hidden />Salin</>}</button>
  </div>;
}

/* ---------- Pengaturan ---------- */

function Settings({ album, photoAlbums, onSaved, onDeleted, demo }: { album: Album | null; photoAlbums: Album[]; onSaved: (album: Album) => void; onDeleted?: () => void; demo?: boolean }) {
  const [draft, setDraft] = useState<Draft>(album ? draftOf(album) : blank);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft(current => ({ ...current, [key]: value }));
  const slugIssue = draft.slug ? slugProblem(draft.slug) : null;
  const save = async () => {
    if (!draft.title.trim()) { setNote({ tone: "error", text: "Isi judul album." }); return; }
    if (slugIssue || !draft.slug) { setNote({ tone: "error", text: slugIssue ?? "Isi alamat album." }); return; }
    if (draft.pinMode === "set" && !/^\d{4,8}$/.test(draft.pin)) { setNote({ tone: "error", text: "PIN 4 sampai 8 angka." }); return; }
    const wishWords = draft.wishWords ? Number(draft.wishWords) : null;
    if (wishWords !== null && !(Number.isInteger(wishWords) && wishWords >= 1 && wishWords <= WISH_WORDS_MOST)) { setNote({ tone: "error", text: `Batas kata 1 sampai ${WISH_WORDS_MOST}, atau kosongkan.` }); return; }
    setBusy(true); setNote(null);
    const body = {
      slug: draft.slug, title: draft.title, tagline: draft.tagline, mode: draft.mode, active: draft.active, toTv: draft.toTv,
      signTitle: draft.signTitle, signLine: draft.signLine, names: draft.names, maxItems: draft.maxItems,
      ...(draft.pinMode === "set" ? { pin: draft.pin } : draft.pinMode === "open" ? { pin: "" } : {}),
      // The wall plan only when it changed, so an album saves as before while its migration waits.
      ...(fromLocal(draft.wishesAt) !== (album?.wishesAt ? fromLocal(toLocal(album.wishesAt)) : null) ? { wishesAt: fromLocal(draft.wishesAt) } : {}),
      ...((draft.wallAlbumId || null) !== (album?.wallAlbumId ?? null) ? { wallAlbumId: draft.wallAlbumId || null } : {}),
      ...(wishWords !== (album?.wishWords ?? null) ? { wishWords } : {}),
      ...(draft.wallShow !== (album?.wallShow ?? "auto") ? { wallShow: draft.wallShow } : {}),
    };
    try {
      const saved = demo
        ? { ...(album ?? { id: `demo-${Date.now()}`, used: 0, hasPin: false, cover: null }), ...body, hasPin: draft.pinMode === "set" || (draft.pinMode === "keep" && Boolean(album?.hasPin)) } as Album
        : album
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
    try { if (!demo) await adminRequest(upApi.adminAlbum(album.id), { method: "DELETE" }); onDeleted(); }
    catch (cause) { setNote({ tone: "error", text: errorMessage(cause) }); setBusy(false); }
  };

  return <form className={css.form} onSubmit={event => { event.preventDefault(); void save(); }} noValidate>
    <fieldset className={css.group}>
      <legend>Album</legend>
      <div className={css.twin}>
        <label className={css.field}><span>Judul</span>
          <input value={draft.title} maxLength={80} onChange={event => set("title", event.target.value)} placeholder="mis. A Thousand Wishes" /></label>
        <label className={css.field}><span>Baris kedua</span>
          <input value={draft.tagline} maxLength={80} onChange={event => set("tagline", event.target.value)} placeholder="mis. One Christmas, One Light" /></label>
      </div>
      <label className={css.field}><span>Alamat</span>
        <span className={css.prefixed}><span>/up/</span><input value={draft.slug} maxLength={32} onChange={event => set("slug", event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} placeholder="ctl" /></span>
        {slugIssue ? <small className={css.error}>{slugIssue}</small> : album && draft.slug !== album.slug ? <small className={css.warn}>Alamat lama berhenti bekerja, termasuk QR yang sudah dicetak.</small> : <small>Huruf kecil, angka, dan tanda minus. Pendek lebih mudah diketik.</small>}</label>
      <div className={css.field}><span>Jenis</span>
        <span className={css.choices}>
          {albumModes.map(mode => <label key={mode} className={css.choice}>
            <input type="radio" name="mode" checked={draft.mode === mode} onChange={() => set("mode", mode)} />
            <span>{mode === "wish" ? <Quote size={18} aria-hidden /> : <Images size={18} aria-hidden />}<strong>{albumModeLabels[mode]}</strong>
              <small>{mode === "wish" ? "Tamu menulis harapan, foto boleh. Ada Wishing Wall." : "Hanya foto, mis. untuk fotografer."}</small></span>
          </label>)}
        </span>
      </div>
    </fieldset>

    <fieldset className={css.group}>
      <legend>Siapa yang bisa mengirim</legend>
      <span className={css.segment}>
        <label><input type="radio" name="pin" checked={draft.pinMode === "open"} onChange={() => set("pinMode", "open")} />Terbuka untuk umum</label>
        {album?.hasPin && <label><input type="radio" name="pin" checked={draft.pinMode === "keep"} onChange={() => set("pinMode", "keep")} />PIN tetap</label>}
        <label><input type="radio" name="pin" checked={draft.pinMode === "set"} onChange={() => set("pinMode", "set")} />{album?.hasPin ? "PIN baru" : "Pakai PIN"}</label>
      </span>
      {draft.pinMode === "set" && <label className={css.field}><span>PIN</span><span className={css.prefixed}><span><KeyRound size={16} aria-hidden /></span>
        <input value={draft.pin} inputMode="numeric" maxLength={8} onChange={event => set("pin", event.target.value.replace(/\D/g, ""))} placeholder="4 sampai 8 angka" /></span></label>}
      {draft.mode === "wish" && <label className={css.field}><span>Nama pengirim di layar</span>
        <select value={draft.names} onChange={event => set("names", event.target.value as AlbumNames)}>
          {albumNames.map(names => <option key={names} value={names}>{albumNameLabels[names]}</option>)}
        </select></label>}
      {draft.mode === "wish" && <label className={css.field}><span>Tampilan Wishing Wall</span>
        <select value={draft.wallShow} onChange={event => set("wallShow", event.target.value as WallShow)}>
          {wallShows.map(show => <option key={show} value={show}>{wallShowLabels[show]}</option>)}
        </select>
        <small>Berlaku di layar dalam beberapa detik, tanpa memuat ulang.</small></label>}
      {draft.mode === "wish" && <div className={css.field}>
        <label htmlFor="wish-words" className={css.wordsLabel}>Batas kata harapan</label>
        <span className={css.wordsRow}>
          <input id="wish-words" type="number" inputMode="numeric" min={1} max={WISH_WORDS_MOST} value={draft.wishWords} placeholder="mis. 3" aria-describedby="wish-words-hint"
            onChange={event => set("wishWords", event.target.value.replace(/\D/g, "").slice(0, 2))} />
          {["", "3", "5", "10"].map(value => <button key={value || "none"} type="button" className={css.wordChip} aria-pressed={draft.wishWords === value}
            onClick={() => set("wishWords", value)}>{value ? `${value} kata` : "Tanpa batas"}</button>)}
        </span>
        <small id="wish-words-hint">Kosongkan untuk tanpa batas kata (paling panjang {WISH_MESSAGE_MOST} huruf). Isi 1 sampai {WISH_WORDS_MOST}.</small>
      </div>}
      <div className={css.twin}>
        <label className={css.field}><span>Batas kiriman</span>
          <input type="number" min={1} max={5000} value={draft.maxItems} onChange={event => set("maxItems", Math.max(1, Math.min(5000, Number(event.target.value) || 1)))} /></label>
        <label className={css.switch}><input type="checkbox" role="switch" checked={draft.active} onChange={event => set("active", event.target.checked)} />
          <span><strong>Album dibuka</strong><small>Matikan untuk berhenti menerima kiriman.</small></span></label>
      </div>
    </fieldset>

    {draft.mode === "wish" && <fieldset className={css.group}>
      <legend>Jadwal Wishing Wall</legend>
      <div className={css.twin}>
        <label className={css.field}><span>Harapan tampil mulai (WIB)</span>
          <input type="datetime-local" value={draft.wishesAt} onChange={event => set("wishesAt", event.target.value)} />
          <small>Kosong: harapan langsung tampil. Kiriman sebelum jam ini tetap masuk dan menunggu.</small></label>
        <label className={css.field}><span>Sebelum itu, putar foto dari</span>
          <select value={draft.wallAlbumId} onChange={event => set("wallAlbumId", event.target.value)}>
            <option value="">Tidak ada (layar undangan dengan QR)</option>
            {photoAlbums.map(item => <option key={item.id} value={item.id}>{item.title} (/up/{item.slug})</option>)}
          </select>
          <small>{photoAlbums.length ? "Foto tampil satu per satu dengan signature album itu." : "Buat dulu album berjenis Foto saja, mis. /up/ctl-foto."}</small></label>
      </div>
    </fieldset>}

    <fieldset className={css.group}>
      <legend>TV kantor</legend>
      <label className={css.switch}><input type="checkbox" role="switch" checked={draft.toTv} onChange={event => set("toTv", event.target.checked)} />
        <span><strong>Foto langsung ke TV</strong><small>Tampil di tayangan &ldquo;Foto acara&rdquo; begitu terkirim. Mati: pilih sendiri dari tab Kiriman.</small></span></label>
      <div className={css.twin}>
        <label className={css.field}><span>Signature di pojok foto</span>
          <input value={draft.signTitle} maxLength={40} onChange={event => set("signTitle", event.target.value)} placeholder="mis. A Thousand Wishes" /></label>
        <label className={css.field}><span>Baris signature</span>
          <input value={draft.signLine} maxLength={40} onChange={event => set("signLine", event.target.value)} placeholder="mis. Christmas Tree Lighting 2026" /></label>
      </div>
    </fieldset>

    {note && <p className={note.tone === "ok" ? css.ok : css.error} role={note.tone === "ok" ? "status" : "alert"}>{note.text}</p>}
    <div className={css.formFoot}>
      <button type="submit" className={css.primary} disabled={busy}>{busy ? <LoaderCircle size={18} className={css.spin} aria-hidden /> : <Save size={18} aria-hidden />}{album ? "Simpan" : "Buat album"}</button>
      {album && onDeleted && <button type="button" className={css.danger} onClick={() => void remove()} disabled={busy}><Trash2 size={16} aria-hidden />Hapus album</button>}
    </div>
  </form>;
}

/* ---------- Kiriman ---------- */

function Items({ album, onCount, demo }: { album: Album; onCount: (used: number) => void; demo?: Item[] }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [problem, setProblem] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [viewing, setViewing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const countRef = useRef(onCount);
  useEffect(() => { countRef.current = onCount; }, [onCount]);

  const demoRef = useRef(demo);
  const load = useCallback(async () => {
    if (demoRef.current) { setItems(current => current ?? demoRef.current ?? []); return; }
    try {
      const list = (await adminRequest<Item[]>(upApi.adminItems(album.id))).data ?? [];
      setItems(list); setProblem(""); countRef.current(list.length);
    } catch (cause) { setProblem(errorMessage(cause)); }
  }, [album.id]);
  // While the album is open the grid keeps up by itself: on the night, a wish to hide shows within seconds.
  useEffect(() => {
    const first = window.setTimeout(() => { void load(); }, 0);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void load(); }, 10_000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [load]);

  const change = async (ids: string[], patch: Patch) => {
    if (!ids.length) return;
    setItems(list => list?.map(item => ids.includes(item.id) ? { ...item, ...patch } : item) ?? null);
    setBusy(true);
    try { if (!demo) await Promise.all(ids.map(id => adminRequest(upApi.adminItem(album.id, id), { method: "PATCH", body: JSON.stringify(patch) }))); }
    catch (cause) { setProblem(errorMessage(cause)); void load(); }
    finally { setBusy(false); }
  };
  const remove = async (ids: string[]) => {
    if (!window.confirm(ids.length === 1 ? "Hapus kiriman ini beserta fotonya? Ini tidak bisa dibatalkan." : `Hapus ${ids.length} kiriman beserta fotonya? Ini tidak bisa dibatalkan.`)) return;
    setItems(list => list?.filter(item => !ids.includes(item.id)) ?? null);
    setPicked(new Set()); setViewing(null); setBusy(true);
    try { if (!demo) await Promise.all(ids.map(id => adminRequest(upApi.adminItem(album.id, id), { method: "DELETE" }))); }
    catch (cause) { setProblem(errorMessage(cause)); }
    finally { setBusy(false); void load(); }
  };

  const counts = useMemo(() => {
    const list = items ?? [];
    return { all: list.length, shown: list.filter(item => !item.hidden).length, hidden: list.filter(item => item.hidden).length, tv: list.filter(item => item.onTv && !item.hidden).length };
  }, [items]);
  const shown = useMemo(() => {
    const words = query.trim().toLowerCase();
    return (items ?? []).filter(item => (filter === "all" || (filter === "shown" ? !item.hidden : filter === "hidden" ? item.hidden : item.onTv && !item.hidden))
      && (!words || `${item.name} ${item.message}`.toLowerCase().includes(words)));
  }, [items, filter, query]);
  const toggle = (id: string) => setPicked(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const ids = [...picked];
  const pickedItems = (items ?? []).filter(item => picked.has(item.id));
  const stopPicking = () => { setPicking(false); setPicked(new Set()); };

  return <section className={css.items} aria-label="Kiriman">
    <div className={css.toolbar}>
      <span className={css.segment} role="radiogroup" aria-label="Saring kiriman">
        {([["all", "Semua"], ["shown", "Tampil"], ["tv", "Di TV"], ["hidden", "Disembunyikan"]] as const).map(([key, label]) =>
          <label key={key}><input type="radio" name="filter" checked={filter === key} onChange={() => setFilter(key)} />{label}<span className={css.segCount}>{counts[key]}</span></label>)}
      </span>
      <label className={css.search}><Search size={16} aria-hidden /><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Cari nama atau harapan" aria-label="Cari kiriman" /></label>
      <span className={css.toolbarEnd}>
        <span className={css.live} title="Diperbarui otomatis tiap 10 detik"><span className={css.liveDot} aria-hidden />Langsung</span>
        <button type="button" className={css.iconButton} onClick={() => void load()} aria-label="Muat ulang"><RefreshCw size={16} aria-hidden /></button>
        <button type="button" className={picking ? css.primary : css.secondary} aria-pressed={picking} onClick={() => picking ? stopPicking() : setPicking(true)}>
          <SquareCheck size={16} aria-hidden />{picking ? "Selesai" : "Pilih"}</button>
      </span>
    </div>
    {problem && <p className={css.error} role="alert">{problem}</p>}

    {items && <FeedbackSummary items={items} album={album} />}
    {items === null ? <div className={css.grid} aria-busy="true" aria-label="Memuat kiriman">{Array.from({ length: 8 }, (_, index) => <span key={index} className={css.skeleton} />)}</div>
      : shown.length === 0 ? <div className={css.empty}>
        <Images size={28} aria-hidden />
        <p>{items.length === 0 ? "Belum ada kiriman. Begitu ada yang mengirim, muncul di sini dalam beberapa detik." : "Tidak ada kiriman di pilihan ini."}</p>
      </div>
      : <ul className={css.grid}>{shown.map(item => {
        const isPicked = picked.has(item.id);
        return <li key={item.id} className={css.tile} data-hidden={item.hidden || undefined} data-picked={isPicked || undefined}>
          <button type="button" className={css.tileMain} onClick={() => picking ? toggle(item.id) : setViewing(item.id)}
            aria-pressed={picking ? isPicked : undefined}
            aria-label={`${picking ? "Pilih" : "Lihat"}: ${item.message || "foto"}${item.name ? `, dari ${item.name}` : ""}`}>
            {item.thumb
              // eslint-disable-next-line @next/next/no-img-element -- a sent photo
              ? <img src={item.thumb} alt="" loading="lazy" />
              : <span className={css.textTile}><Quote size={22} aria-hidden /><span>{item.message}</span></span>}
            {item.thumb && (item.message || item.name) && <span className={css.caption}>
              {item.message && <span className={css.captionText}>{item.message}</span>}
              {item.name && <span className={css.captionName}>{item.name}</span>}
            </span>}
            {!item.thumb && item.name && <span className={css.textName}>{item.name}</span>}
          </button>
          <span className={css.badges}>
            {item.hidden && <span className={css.badge} data-tone="off"><EyeOff size={13} aria-hidden />Disembunyikan</span>}
            {item.onTv && !item.hidden && <span className={css.badge} data-tone="tv"><Tv size={13} aria-hidden />Di TV</span>}
          </span>
          {picking && <span className={css.check} aria-hidden>{isPicked && <Check size={16} />}</span>}
          <span className={css.tileFoot}>
            <span className={css.tileMeta}>{when(item.createdAt)}</span>
            {!picking && <span className={css.tileActions}>
              <button type="button" className={css.tileButton} onClick={() => void change([item.id], { hidden: !item.hidden })} aria-label={item.hidden ? "Tampilkan lagi" : "Sembunyikan"} title={item.hidden ? "Tampilkan lagi" : "Sembunyikan"}>
                {item.hidden ? <Eye size={17} aria-hidden /> : <EyeOff size={17} aria-hidden />}</button>
              {item.thumb && <button type="button" className={css.tileButton} data-on={item.onTv || undefined} onClick={() => void change([item.id], { onTv: !item.onTv })}
                aria-label={item.onTv ? "Turunkan dari TV" : "Tampilkan di TV"} title={item.onTv ? "Turunkan dari TV" : "Tampilkan di TV"}><Tv size={17} aria-hidden /></button>}
              {item.thumb && <a className={css.tileButton} href={upApi.adminDownload(album.id, item.id)} aria-label="Unduh foto asli" title="Unduh foto asli"><Download size={17} aria-hidden /></a>}
            </span>}
          </span>
        </li>;
      })}</ul>}

    {picking && <div className={css.bulkBar} role="toolbar" aria-label="Aksi untuk kiriman terpilih">
      <span className={css.bulkCount}>{ids.length} dipilih</span>
      <button type="button" className={css.bulkLink} onClick={() => setPicked(new Set(shown.map(item => item.id)))}>Pilih semua ({shown.length})</button>
      <span className={css.bulkActions}>
        <button type="button" className={css.secondary} disabled={!ids.length || busy} onClick={() => void change(ids, { hidden: true })}><EyeOff size={16} aria-hidden />Sembunyikan</button>
        <button type="button" className={css.secondary} disabled={!ids.length || busy} onClick={() => void change(ids, { hidden: false })}><Eye size={16} aria-hidden />Tampilkan</button>
        <button type="button" className={css.secondary} disabled={!pickedItems.some(item => item.thumb) || busy} onClick={() => void change(pickedItems.filter(item => item.thumb).map(item => item.id), { onTv: true })}><Tv size={16} aria-hidden />Ke TV</button>
        <button type="button" className={css.secondary} disabled={!pickedItems.some(item => item.onTv) || busy} onClick={() => void change(pickedItems.filter(item => item.onTv).map(item => item.id), { onTv: false })}>Turunkan dari TV</button>
        <button type="button" className={css.danger} disabled={!ids.length || busy} onClick={() => void remove(ids)}><Trash2 size={16} aria-hidden />Hapus</button>
      </span>
    </div>}

    {viewing && <Viewer items={shown} id={viewing} albumId={album.id} onMove={setViewing} onClose={() => setViewing(null)}
      onChange={(id, patch) => void change([id], patch)} onRemove={id => void remove([id])} />}
  </section>;
}

/** One sent item large, with its words and the same actions; the arrow keys go through the grid's current list. */
function Viewer({ items, id, albumId, onMove, onClose, onChange, onRemove }: {
  items: Item[]; id: string; albumId: string; onMove: (id: string) => void; onClose: () => void;
  onChange: (id: string, patch: Patch) => void; onRemove: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const index = items.findIndex(item => item.id === id);
  const item = items[index];
  const go = useCallback((step: number) => { const next = items[index + step]; if (next) onMove(next.id); }, [items, index, onMove]);
  useEffect(() => { const node = dialog.current; if (node && !node.open) node.showModal(); }, []);
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === "ArrowRight") go(1); if (event.key === "ArrowLeft") go(-1); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [go]);
  if (!item) return null;
  return <dialog ref={dialog} className={css.viewer} onClose={onClose} onClick={event => { if (event.target === dialog.current) dialog.current?.close(); }} aria-label="Lihat kiriman">
    <div className={css.viewerBody}>
      <div className={css.viewerStage}>
        {item.large
          // eslint-disable-next-line @next/next/no-img-element -- a sent photo, large
          ? <img src={item.large} alt={item.message || "Foto kiriman"} />
          : <p className={css.viewerQuote}><Quote size={28} aria-hidden />{item.message}</p>}
        <button type="button" className={css.navButton} data-side="left" onClick={() => go(-1)} disabled={index <= 0} aria-label="Sebelumnya"><ChevronLeft size={24} aria-hidden /></button>
        <button type="button" className={css.navButton} data-side="right" onClick={() => go(1)} disabled={index >= items.length - 1} aria-label="Berikutnya"><ChevronRight size={24} aria-hidden /></button>
      </div>
      <aside className={css.viewerSide}>
        <div className={css.viewerTop}>
          <span className={css.viewerIndex}>{index + 1} dari {items.length}</span>
          <button type="button" className={css.iconButton} onClick={() => dialog.current?.close()} aria-label="Tutup"><X size={18} aria-hidden /></button>
        </div>
        {item.large && item.message && <p className={css.viewerMessage}>{item.message}</p>}
        <p className={css.viewerMeta}>{item.name || "Tanpa nama"}{item.name && !item.showName ? " · nama disembunyikan di layar" : ""}<br />{when(item.createdAt)} WIB</p>
        {item.feedback && <FeedbackOf feedback={item.feedback} />}
        <span className={css.chips}>
          {item.hidden && <span className={css.chip} data-tone="off">Disembunyikan</span>}
          {item.onTv && !item.hidden && <span className={css.chip} data-tone="tv">Di TV</span>}
        </span>
        <div className={css.viewerActions}>
          <button type="button" className={css.secondary} onClick={() => onChange(item.id, { hidden: !item.hidden })}>
            {item.hidden ? <><Eye size={16} aria-hidden />Tampilkan lagi</> : <><EyeOff size={16} aria-hidden />Sembunyikan</>}</button>
          {item.thumb && <button type="button" className={css.secondary} onClick={() => onChange(item.id, { onTv: !item.onTv })}><Tv size={16} aria-hidden />{item.onTv ? "Turunkan dari TV" : "Tampilkan di TV"}</button>}
          {item.thumb && <a className={css.secondary} href={upApi.adminDownload(albumId, item.id)}><Download size={16} aria-hidden />Unduh asli</a>}
          <button type="button" className={css.danger} onClick={() => onRemove(item.id)}><Trash2 size={16} aria-hidden />Hapus</button>
        </div>
      </aside>
    </div>
  </dialog>;
}

/* ---------- Feedback (11 Dec 2026) ---------- */

/** One sender's answers, in the viewer. */
function FeedbackOf({ feedback }: { feedback: Feedback }) {
  return <dl className={css.answers}>
    {feedbackScales.map(({ key, question, labels }) => feedback[key] ? <div key={key}><dt>{question}</dt>
      <dd>{FEEDBACK_FACES[feedback[key]! - 1]} {feedback[key]} · {labels[feedback[key]! - 1]}</dd></div> : null)}
    {feedbackOpen.map(({ key, question }) => feedback[key]?.trim() ? <div key={key}><dt>{question}</dt><dd>{feedback[key]}</dd></div> : null)}
  </dl>;
}

/** Everyone's answers at a glance: per question the average and how many chose each face; the written answers; a CSV of all. */
function FeedbackSummary({ items, album }: { items: Item[]; album: Album }) {
  const answers = items.filter(item => item.feedback);
  if (!answers.length) return null;
  const csv = () => {
    const cell = (value: string | number | null | undefined) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const head = ["Waktu", "Nama", "Harapan", ...feedbackScales.map(({ question }) => question), ...feedbackOpen.map(({ question }) => question)];
    const rows = answers.map(item => [when(item.createdAt), item.name, item.message,
      ...feedbackScales.map(({ key }) => item.feedback?.[key] ?? ""), ...feedbackOpen.map(({ key }) => item.feedback?.[key] ?? "")]);
    const blob = new Blob(["\ufeff" + [head, ...rows].map(row => row.map(cell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob); link.download = `feedback-${album.slug}.csv`; link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  return <section className={css.card} aria-label="Feedback kegiatan">
    <div className={css.feedbackHead}>
      <h3 className={css.feedbackTitle}>Feedback kegiatan <span className={css.segCount}>{answers.length} orang</span></h3>
      <button type="button" className={css.secondary} onClick={csv}><Download size={16} aria-hidden />Unduh CSV</button>
    </div>
    <div className={css.feedbackScales}>
      {feedbackScales.map(({ key, question }) => {
        const scores = answers.map(item => item.feedback?.[key]).filter((score): score is number => !!score);
        const average = scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : 0;
        return <div key={key} className={css.feedbackScale}>
          <p className={css.feedbackQuestion}>{question}</p>
          <p className={css.feedbackAverage}>{scores.length ? <>{FEEDBACK_FACES[Math.round(average) - 1]} <strong>{average.toFixed(1).replace(".", ",")}</strong> dari 5</> : "Belum dijawab"}<small>{scores.length} jawaban</small></p>
          <ul className={css.feedbackBars}>
            {FEEDBACK_FACES.map((face, index) => {
              const count = scores.filter(score => score === index + 1).length;
              return <li key={face} title={`${index + 1}: ${count} orang`}><span aria-hidden>{face}</span>
                <span className={css.feedbackBar}><span style={{ width: `${scores.length ? (count / scores.length) * 100 : 0}%` }} /></span><span>{count}</span></li>;
            })}
          </ul>
        </div>;
      })}
    </div>
    {feedbackOpen.map(({ key, question }) => {
      const written = answers.filter(item => item.feedback?.[key]?.trim());
      return written.length ? <details key={key} className={css.feedbackOpen}>
        <summary>{question} <span className={css.segCount}>{written.length}</span></summary>
        <ul>{written.map(item => <li key={item.id}>{item.feedback?.[key]}<small>{item.name || "Tanpa nama"}</small></li>)}</ul>
      </details> : null;
    })}
  </section>;
}

/* ---------- Kontrol layar (11 Dec 2026) ---------- */

const WALL_CONTROL: { show: WallShow; label: string; hint: string }[] = [
  { show: "auto", label: "Otomatis", hint: "Kartu, awan kata, lalu video" },
  { show: "cards", label: "Kartu harapan", hint: "Hanya kartu, bergantian halaman" },
  { show: "words", label: "Awan kata", hint: "Hanya kata yang paling sering" },
  { show: "video", label: "Video", hint: "Hanya video, diulang terus" },
];
const VIDEO_TYPES = ["video/mp4", "video/webm"] as const;
const VIDEO_MOST = 200 * 1024 * 1024;

/** Sends a file straight to storage with its progress (0 to 1). */
function putFile(url: string, file: File, onProgress: (share: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", file.type);
    request.upload.onprogress = event => { if (event.lengthComputable) onProgress(event.loaded / event.total); };
    request.onload = () => request.status >= 200 && request.status < 300 ? resolve() : reject(new Error("Unggah video gagal. Coba lagi."));
    request.onerror = () => reject(new Error("Koneksi terputus saat mengunggah. Coba lagi."));
    request.send(file);
  });
}

/**
 * What the Wishing Wall plays now, one tap each, saved at once; the screen follows within seconds. And the wall's video:
 * upload (MP4 or WebM, up to 200 MB), change or remove it.
 */
function WallControl({ album, demo, onSaved }: { album: Album; demo: boolean; onSaved: (patch: Partial<Album>) => void }) {
  const [current, setCurrent] = useState<WallShow>(album.wallShow ?? "auto");
  const [busy, setBusy] = useState<WallShow | null>(null);
  const [problem, setProblem] = useState("");
  const [sending, setSending] = useState<number | null>(null);
  const hasVideo = Boolean(album.wallVideo);
  const fileRef = useRef<HTMLInputElement>(null);
  const pick = async (show: WallShow) => {
    if (show === current || busy) return;
    if (show === "video" && !hasVideo) { setProblem("Unggah videonya dulu."); return; }
    const before = current;
    setCurrent(show); setBusy(show); setProblem("");
    try {
      if (!demo) await adminRequest<Album>(upApi.adminAlbum(album.id), { method: "PATCH", body: JSON.stringify({ wallShow: show }) });
      onSaved({ wallShow: show });
    } catch (cause) { setCurrent(before); setProblem(errorMessage(cause)); }
    finally { setBusy(null); }
  };
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setProblem("");
    const mime = file.type as (typeof VIDEO_TYPES)[number];
    if (!VIDEO_TYPES.includes(mime)) { setProblem("Pilih video MP4 atau WebM."); return; }
    if (file.size > VIDEO_MOST) { setProblem("Video lebih dari 200 MB. Perkecil dulu."); return; }
    setSending(0);
    try {
      if (demo) { onSaved({ wallVideo: true }); return; }
      const start = (await adminRequest<{ key: string; uploadUrl: string; token: string }>(upApi.adminVideo(album.id), { method: "POST", body: JSON.stringify({ mime, size: file.size }) })).data!;
      await putFile(start.uploadUrl, file, share => setSending(share));
      const saved = (await adminRequest<Album>(upApi.adminVideo(album.id), { method: "PUT", body: JSON.stringify({ mime, size: file.size, key: start.key, token: start.token }) })).data!;
      onSaved({ wallVideo: saved.wallVideo ?? true, wallShow: saved.wallShow });
    } catch (cause) { setProblem(errorMessage(cause)); }
    finally { setSending(null); }
  };
  const remove = async () => {
    if (!window.confirm("Hapus video Wishing Wall? Video berhenti tampil di layar.")) return;
    setProblem("");
    try {
      if (!demo) await adminRequest<Album>(upApi.adminVideo(album.id), { method: "DELETE" });
      if (current === "video") setCurrent("auto");
      onSaved({ wallVideo: false, ...(current === "video" ? { wallShow: "auto" as WallShow } : {}) });
    } catch (cause) { setProblem(errorMessage(cause)); }
  };
  return <section className={css.control} aria-label="Kontrol Wishing Wall">
    <div className={css.controlHead}>
      <Monitor size={18} aria-hidden />
      <strong>Tampil di layar sekarang</strong>
      <span className={css.controlNote}>Berubah di layar dalam beberapa detik</span>
    </div>
    <div className={css.controlButtons} role="radiogroup" aria-label="Tampilan Wishing Wall">
      {WALL_CONTROL.map(({ show, label, hint }) => <button key={show} type="button" role="radio" aria-checked={current === show} className={css.controlButton}
        data-on={current === show || undefined} onClick={() => void pick(show)} disabled={(busy !== null && busy !== show) || (show === "video" && !hasVideo)}>
        <span className={css.controlLabel}>{busy === show ? <LoaderCircle size={15} className={css.spin} aria-hidden /> : null}{label}</span>
        <span className={css.controlHint}>{show === "video" && !hasVideo ? "Unggah video dulu" : hint}</span>
      </button>)}
    </div>
    <div className={css.videoRow}>
      <span className={css.videoState}>{sending !== null ? `Mengunggah video… ${Math.round(sending * 100)}%` : hasVideo ? "Video sudah ada. Tampil di Otomatis (setelah awan kata) atau pilih Video." : "Belum ada video. MP4 atau WebM, paling besar 200 MB."}</span>
      {sending !== null && <span className={css.videoBar} aria-hidden><span style={{ width: `${Math.round(sending * 100)}%` }} /></span>}
      <span className={css.videoActions}>
        <button type="button" className={css.secondary} onClick={() => fileRef.current?.click()} disabled={sending !== null}>
          {sending !== null ? <LoaderCircle size={16} className={css.spin} aria-hidden /> : <Upload size={16} aria-hidden />}{hasVideo ? "Ganti video" : "Unggah video"}</button>
        {hasVideo && <button type="button" className={css.danger} onClick={() => void remove()} disabled={sending !== null}><Trash2 size={16} aria-hidden />Hapus</button>}
      </span>
      <input ref={fileRef} type="file" accept="video/mp4,video/webm" hidden onChange={event => { void upload(event.target.files?.[0]); event.target.value = ""; }} />
    </div>
    {problem && <p className={css.error} role="alert">{problem}</p>}
  </section>;
}
