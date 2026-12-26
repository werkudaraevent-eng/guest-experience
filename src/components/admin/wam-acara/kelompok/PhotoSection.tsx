"use client";

import { useRef } from "react";
import { ConsoleButton } from "@/components/console";
import { Notice } from "@/components/ui";
import { TEAM_PHOTO_MAX_CHANGES, type TeamPhotoView } from "@/lib/main-wam/kelompok-foto";
import { teamPicture } from "@/lib/main-wam/kelompok-gambar";
import { acceptPhotos } from "@/lib/pra-wam/photo";
import own from "./kelompok-admin.module.css";

/**
 * Foto kelompok in the members sheet (migration 202612240001): the photo, how many of the members' 2 uploads
 * are used, and the admin's three actions. The admin's own upload never counts; "Kembalikan jatah" sets the
 * count to 0; "Hapus foto" removes the photo and leaves the count. Null `photo`: the migration has not run.
 */
export function PhotoSection({ groupId, number, label, photo, busy, onUpload, onReset, onRemove }: {
  groupId: string; number: number; label: string; photo: TeamPhotoView | null; busy: string | null;
  onUpload: (file: File) => void; onReset: () => void; onRemove: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const working = busy !== null;
  const mine = busy === `foto-${groupId}`;
  if (!photo) {
    return <section className={own.identity} aria-labelledby={`foto-${groupId}`}>
      <h3 id={`foto-${groupId}`} className={own.identityTitle}>Foto kelompok</h3>
      <Notice tone="warning">Foto kelompok menunggu pembaruan sistem, jadi belum bisa dipasang. Hubungi tim CoE.</Notice>
    </section>;
  }
  const picture = teamPicture(number, "lebar");
  const used = Math.min(photo.changes, TEAM_PHOTO_MAX_CHANGES);
  return <section className={own.identity} aria-labelledby={`foto-${groupId}`}>
    <h3 id={`foto-${groupId}`} className={own.identityTitle}>Foto kelompok</h3>
    <div className={own.photoRow}>
      {photo.url
        // eslint-disable-next-line @next/next/no-img-element
        ? <img className={own.photo} src={photo.url} alt={`Foto ${label}`} width={240} height={160} />
        : picture
          // eslint-disable-next-line @next/next/no-img-element
          ? <img className={own.photo} src={picture} alt={`Gambar standar ${label}`} width={240} height={160} />
          : <div className={own.photoEmpty}>Belum ada foto</div>}
      <div className={own.photoText}>
        {!photo.url && picture && <p>Belum ada foto. Aplikasi dan layar TV memakai gambar standar ini.</p>}
        <p>Anggota sudah memakai <strong>{used} dari {TEAM_PHOTO_MAX_CHANGES}</strong> kali ganti foto.{photo.left === 0 ? " Mereka tidak bisa mengganti lagi sampai jatahnya dikembalikan." : ""}</p>
        <p className={own.photoHint}>Foto yang dipasang panitia tidak mengurangi jatah anggota.</p>
        {!photo.ready && <p className={own.photoHint}>Penyimpanan foto belum disiapkan, jadi foto belum bisa diunggah.</p>}
        <div className={own.photoActions}>
          <ConsoleButton variant="primary" disabled={working || !photo.ready} onClick={() => input.current?.click()}>{mine ? "Menyimpan foto" : photo.url ? "Ganti foto" : "Pasang foto"}</ConsoleButton>
          <ConsoleButton disabled={working || photo.changes === 0} onClick={onReset}>Kembalikan jatah ganti</ConsoleButton>
          {photo.url && <ConsoleButton disabled={working} onClick={onRemove}>Hapus foto</ConsoleButton>}
        </div>
      </div>
    </div>
    <input ref={input} type="file" accept={acceptPhotos} className={own.srOnly} tabIndex={-1} aria-label={`Pilih foto ${label}`}
      onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) onUpload(file); }} />
  </section>;
}
