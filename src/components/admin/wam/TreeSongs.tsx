"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, CalendarDays, Plus, Search, Trash2 } from "lucide-react";
import { Notice } from "@/components/ui";
import { ConsoleButton } from "@/components/console";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { useConfirm } from "@/components/pra-wam/ConfirmDialog";
import { SESSION_SONG_CHARS, SESSION_SONGS_MOST, songId, tidyLyrics, type SessionSongs } from "@/lib/pra-wam/session-songs";
import { praWamSongsApi } from "@/lib/routes";
import css from "./tree-admin.module.css";
import own from "./tree-songs.module.css";

type Choice = { id: string; title: string; startsAt: string | null; status: string };
const when = (iso: string | null) => iso ? new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(iso)) : "Belum ada jam";
const cleaned = (value: SessionSongs): SessionSongs => ({ sessionIds: value.sessionIds, songs: value.songs.map(song => ({ ...song, title: song.title.trim(), by: song.by.trim(), lyrics: tidyLyrics(song.lyrics) })) });

/**
 * Admin Pra WAM → Christmas Tree Lighting → Lirik lagu (10 Dec 2026): the songs participants read in the chosen sessions'
 * detail, to sing along from their phone. Title, singer (optional) and the lyrics pasted as text; a blank line between stanzas.
 */
export function TreeSongs({ initial, sessions, onSaved }: { initial: SessionSongs; sessions: readonly Choice[]; onSaved?: (value: SessionSongs) => void }) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const changed = JSON.stringify(cleaned(draft)) !== JSON.stringify(cleaned(saved));
  const found = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return words.length ? sessions.filter(item => !draft.sessionIds.includes(item.id) && words.every(word => item.title.toLowerCase().includes(word))).slice(0, 8) : [];
  }, [query, sessions, draft.sessionIds]);
  const update = (change: (current: SessionSongs) => SessionSongs) => { setDraft(change); setMessage(null); };
  const setSong = (index: number, patch: Partial<SessionSongs["songs"][number]>) => update(current => ({ ...current, songs: current.songs.map((song, at) => at === index ? { ...song, ...patch } : song) }));
  const move = (index: number, by: -1 | 1) => update(current => { const songs = [...current.songs]; [songs[index], songs[index + by]] = [songs[index + by], songs[index]]; return { ...current, songs }; });
  const problem = draft.songs.findIndex(song => !song.title.trim() || !tidyLyrics(song.lyrics));

  async function save() {
    if (problem >= 0) { setMessage({ tone: "error", text: `Lagu ${problem + 1} belum lengkap: isi judul dan liriknya, atau hapus lagunya.` }); return; }
    setBusy(true); setMessage(null);
    try {
      const result = await adminRequest<SessionSongs>(praWamSongsApi, { method: "PUT", body: JSON.stringify(cleaned(draft)) });
      if (result.data) { setSaved(result.data); setDraft(result.data); onSaved?.(result.data); }
      setMessage({ tone: "success", text: result.message });
    } catch (error) { setMessage({ tone: "error", text: errorMessage(error) }); }
    finally { setBusy(false); }
  }
  async function remove(index: number) {
    const song = draft.songs[index];
    if ((song.title.trim() || song.lyrics.trim()) && !(await confirm({ title: `Hapus ${song.title.trim() || "lagu ini"}?`, body: "Liriknya hilang dari detail sesi setelah disimpan.", confirmLabel: "Hapus", danger: true }))) return;
    update(current => ({ ...current, songs: current.songs.filter((_, at) => at !== index) }));
  }

  return <div className="stack">
    {confirmDialog}
    <div aria-live="polite">{message && <Notice tone={message.tone} role={message.tone === "error" ? "alert" : "status"}>{message.text}</Notice>}</div>
    {changed && !message && <p className={css.unsaved}>Ada perubahan yang belum disimpan.</p>}
    <div className={css.grid}>
      <section className={css.panel} aria-labelledby="lirik-lagu-daftar">
        <h2 id="lirik-lagu-daftar" className={css.h}>Lagu <span className={css.count}>{draft.songs.length}/{SESSION_SONGS_MOST}</span></h2>
        <p className={css.hint}>Peserta membaca lirik ini di HP, di detail sesi yang dipilih. Tempel liriknya satu baris per baris; baris kosong memisahkan bait. Urutan di sini sama dengan urutan di HP.</p>
        {draft.songs.length === 0 && <p className={own.empty}>Belum ada lagu. Tambahkan lagu pertama.</p>}
        <ol className={own.songs}>{draft.songs.map((song, index) => <li key={song.id} className={own.song}>
          <div className={own.songHead}>
            <span className={own.number} aria-hidden>{index + 1}</span>
            <div className={own.moves}>
              <button type="button" className={css.trash} disabled={busy || index === 0} aria-label={`Naikkan ${song.title || `lagu ${index + 1}`}`} title="Naikkan" onClick={() => move(index, -1)}><ArrowUp size={18} aria-hidden /></button>
              <button type="button" className={css.trash} disabled={busy || index === draft.songs.length - 1} aria-label={`Turunkan ${song.title || `lagu ${index + 1}`}`} title="Turunkan" onClick={() => move(index, 1)}><ArrowDown size={18} aria-hidden /></button>
              <button type="button" className={css.trash} disabled={busy} aria-label={`Hapus ${song.title || `lagu ${index + 1}`}`} title="Hapus lagu" onClick={() => { void remove(index); }}><Trash2 size={18} aria-hidden /></button>
            </div>
          </div>
          <div className={own.fields}>
            <label className={own.label}><span>Judul lagu</span><input className="input" value={song.title} maxLength={80} disabled={busy} onChange={event => setSong(index, { title: event.target.value })} /></label>
            <label className={own.label}><span>Penyanyi atau keterangan <span className={own.optional}>opsional</span></span><input className="input" value={song.by} maxLength={80} placeholder="Misalnya Paduan suara" disabled={busy} onChange={event => setSong(index, { by: event.target.value })} /></label>
          </div>
          <label className={own.label}><span>Lirik</span>
            <textarea className={`input ${own.lyrics}`} rows={12} value={song.lyrics} maxLength={SESSION_SONG_CHARS} placeholder="Tempel lirik di sini, satu baris per baris. Baris kosong memisahkan bait." disabled={busy} onChange={event => setSong(index, { lyrics: event.target.value })} />
          </label>
        </li>)}</ol>
        <button type="button" className={css.add} disabled={busy || draft.songs.length >= SESSION_SONGS_MOST}
          onClick={() => update(current => ({ ...current, songs: [...current.songs, { id: songId(current.songs.map(song => song.id)), title: "", by: "", lyrics: "" }] }))}><Plus aria-hidden />Tambah lagu</button>
      </section>

      <div className="stack">
        <section className={css.panel} aria-labelledby="lirik-lagu-sesi">
          <h2 id="lirik-lagu-sesi" className={css.h}>Tampil di sesi</h2>
          <p className={css.hint}>Lirik muncul di detail sesi ini untuk semua pesertanya (juga di halaman Christmas Tree Lighting bila sesinya dipakai di sana). Tanpa sesi, lirik tidak tampil di mana pun.</p>
          {draft.sessionIds.length > 0 && <ul className={css.list}>{draft.sessionIds.map(id => {
            const session = sessions.find(item => item.id === id);
            return <li key={id}><CalendarDays aria-hidden /><span><strong>{session?.title ?? "Sesi tidak ditemukan"}</strong><small>{session ? when(session.startsAt) : "Mungkin sudah dihapus"}</small></span>
              <ConsoleButton className={css.danger} disabled={busy} onClick={() => update(current => ({ ...current, sessionIds: current.sessionIds.filter(item => item !== id) }))}>Lepas</ConsoleButton></li>;
          })}</ul>}
          <label className={css.search}><span className="sr-only">Cari sesi</span><Search aria-hidden />
            <input className="input" type="search" value={query} placeholder="Cari judul sesi" disabled={busy || draft.sessionIds.length >= 20} onChange={event => setQuery(event.target.value)} /></label>
          {found.length > 0 && <ul className={css.list}>{found.map(item => <li key={item.id}>
            <button type="button" className={css.pick} disabled={busy} onClick={() => { update(current => ({ ...current, sessionIds: [...current.sessionIds, item.id] })); setQuery(""); }}>
              <CalendarDays aria-hidden /><span><strong>{item.title}</strong><small>{when(item.startsAt)}{item.status === "draf" ? " · draf" : ""}</small></span><em>Pilih</em>
            </button></li>)}</ul>}
        </section>
        <ConsoleButton variant="primary" disabled={busy || !changed} onClick={() => { void save(); }}>{busy ? "Menyimpan…" : "Simpan lirik"}</ConsoleButton>
      </div>
    </div>
  </div>;
}
