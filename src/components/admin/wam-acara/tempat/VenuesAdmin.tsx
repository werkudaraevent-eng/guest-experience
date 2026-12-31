"use client";

import { useState } from "react";
import { ImageOff, Pencil } from "lucide-react";
import { ConsoleButton, Pill } from "@/components/console";
import { Notice } from "@/components/ui";
import { isHeld, venuePhotos, type VenueBoard } from "@/lib/main-wam/admin/tempat";
import { MessageLine, Waiting, type Message } from "../isi/fields";
import isi from "../isi/isi.module.css";
import { VenueEditor } from "./VenueEditor";
import css from "./tempat.module.css";

/** Admin WAM 2026 → Tempat dan hotel: every venue, shown or hidden; "Ubah" opens its editor. */
export function VenuesAdmin({ initial, preview = false, now: at }: { initial: VenueBoard; preview?: boolean; /** Fixed in tests. */ now?: number }) {
  const [board, setBoard] = useState(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const [now] = useState(() => at ?? Date.now());
  const venue = board.venues.find(item => item.id === editing);

  return <div className={isi.page}>
    {!board.migrated && <Waiting what="Tempat dan hotel" />}
    {board.migrated && !board.storage && <Notice tone="warning">Foto belum bisa diunggah karena penyimpanan berkas belum disiapkan. Teks tetap bisa diubah. Hubungi tim CoE.</Notice>}
    {board.broken.length > 0 && <Notice tone="error">{`Isi tempat ini tidak terbaca dan tidak tampil ke peserta: ${board.broken.join(", ")}. Hubungi tim CoE.`}</Notice>}
    <MessageLine message={message} />
    {board.venues.length > 0 ? <ul className={css.venues} aria-label="Daftar tempat">
      {board.venues.map(item => {
        const photos = venuePhotos(item), held = photos.filter(photo => isHeld(photo, now)).length, cover = photos.find(photo => board.links[photo.key]);
        return <li key={item.id} className={`${isi.item} ${css.venue} ${item.published ? "" : isi.itemDraft}`}>
          {cover
            // eslint-disable-next-line @next/next/no-img-element -- a private photo behind a signed address
            ? <img className={css.cover} src={board.links[cover.key]} alt="" loading="lazy" width={cover.width} height={cover.height} />
            : <span className={`${css.cover} ${css.noCover}`} aria-hidden><ImageOff size={22} /></span>}
          <div className={css.venueWords}>
            <h2 className={isi.itemTitle}>{item.name}</h2>
            <p className={`${isi.itemSub} ${isi.clamp}`}>{item.about}</p>
            <div className={isi.chips}>
              {item.published ? <Pill tone="ok">Tampil</Pill> : <Pill>Tersembunyi</Pill>}
              <Pill tone="neutral">{photos.length ? `${photos.length} foto` : "Belum ada foto"}</Pill>
              {item.hotel && <Pill tone="blue">Info hotel</Pill>}
              {held > 0 && <Pill tone="warn">{`${held} foto ditahan`}</Pill>}
            </div>
          </div>
          <ConsoleButton icon={<Pencil size={16} aria-hidden />} aria-label={`Ubah ${item.name}`} onClick={() => { setMessage(null); setEditing(item.id); }}>Ubah</ConsoleButton>
        </li>;
      })}
    </ul> : board.migrated && !board.broken.length && <div className={isi.empty}><h2>Belum ada tempat</h2><p>Tempat baru dimasukkan oleh tim CoE.</p></div>}
    {venue && <VenueEditor key={`${venue.id}-${venue.version}`} board={board} venue={venue} preview={preview} now={now} onClose={() => setEditing(null)}
      onSaved={(next, text) => { setBoard(next); setEditing(null); setMessage({ tone: "success", text }); }} />}
  </div>;
}
