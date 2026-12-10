"use client";

import { useState } from "react";
import { ExternalLink, Music, Plus } from "lucide-react";
import { Notice } from "@/components/ui";
import { ConsoleButton, ConsoleButtonLink, PageHeader, type Crumb } from "@/components/console";
import { useConfirm } from "@/components/pra-wam/ConfirmDialog";
import akun from "@/components/admin/wam/akun/akun.module.css";
import { timingSummary } from "@/lib/tv/songs";
import { tvSongPath } from "@/lib/routes";
import type { SongsAdmin } from "@/lib/server/tv/songs";
import { SongEditor } from "./SongEditor";
import css from "./tv-songs.module.css";

/**
 * Admin TV → Lirik lagu (10 Dec 2026, for the Christmas event): the songs whose lyrics the main screen shows in step with
 * the audio. One row per song (title, singer, how many lines have their time); the row opens the editor. Each row also
 * opens its player in a new tab, for the laptop that drives the main screen.
 */
export function TvSongs({ initial, crumbs, title, migration }: { initial: SongsAdmin; crumbs: readonly Crumb[]; title: string; migration: string }) {
  const [list, setList] = useState(initial);
  /** The open song: its id, "baru" for a new one, or null. */
  const [open, setOpen] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const song = open && open !== "baru" ? list.songs.find(item => item.id === open) ?? null : null;

  return <>
    {confirmDialog}
    <PageHeader crumbs={crumbs} title={title} subtitle="Lirik di layar utama, berjalan bersama lagunya."
      actions={<ConsoleButton variant="primary" icon={<Plus size={18} aria-hidden />} disabled={!list.ready} onClick={() => setOpen("baru")}>Tambah lagu</ConsoleButton>} />
    {!list.ready && <Notice tone="warning">Lirik lagu menunggu migrasi {migration}. Jalankan di Supabase SQL Editor, lalu muat ulang halaman ini.</Notice>}
    {list.ready && !list.storageReady && <Notice tone="warning">Penyimpanan berkas belum disiapkan, jadi audio belum bisa diunggah. Lirik tetap bisa diisi dan maju dengan tombol.</Notice>}

    {list.ready && <section className={akun.section} aria-label="Daftar lagu">
      {list.songs.length === 0
        ? <div className={css.empty}>
          <p>Belum ada lagu.</p>
          <ConsoleButton variant="primary" icon={<Plus size={18} aria-hidden />} onClick={() => setOpen("baru")}>Tambah lagu</ConsoleButton>
        </div>
        : <ul className={css.list}>
          {list.songs.map(item => <li key={item.id} className={css.row}>
            <button type="button" className={css.open} onClick={() => setOpen(item.id)}>
              <span className={css.icon} aria-hidden><Music size={20} /></span>
              <span className={css.text}>
                <span className={css.name}>{item.title}</span>
                <span className={css.line}>{[item.artist, timingSummary(item.lines), item.hasAudio ? "Ada audio" : "Belum ada audio"].filter(Boolean).join(" · ")}</span>
              </span>
            </button>
            <ConsoleButtonLink href={tvSongPath(item.id)} target="_blank" rel="noopener" icon={<ExternalLink size={18} aria-hidden />} aria-label={`Buka layar lirik ${item.title}`}>Layar</ConsoleButtonLink>
          </li>)}
        </ul>}
    </section>}

    {open && <SongEditor key={open} song={song} storageReady={list.storageReady} confirm={confirm}
      onSaved={(next, closing) => { setList(next); if (closing) setOpen(null); }}
      onClose={() => setOpen(null)} />}
  </>;
}
