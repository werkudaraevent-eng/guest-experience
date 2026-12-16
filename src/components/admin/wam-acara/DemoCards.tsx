"use client";

import { useState } from "react";
import { Users } from "lucide-react";
import { Card, ConsoleButton, ConsoleButtonLink } from "@/components/console";
import { Notice } from "@/components/ui";
import type { MainWamMode } from "@/lib/main-wam/types";
import { mainWamAdminPath } from "@/lib/routes";
import css from "./main-wam-settings.module.css";

/**
 * Admin WAM 2026 → Pengaturan: satu tombol cepat untuk menggantikan Pra WAM di /wam dengan WAM 2026.
 * Selama belum aktif, /wam tetap menjalankan Pra WAM dan /wam2026 dipakai sebagai tempat uji coba;
 * saat aktif, /wam langsung menyajikan WAM 2026 (PWA karyawan tetap utuh), halaman Pra WAM
 * disembunyikan, dan /wam2026 dialihkan ke /wam, sementara Admin Pra WAM dan Admin WAM 2026 tetap terpisah.
 */
export function ReplacePraWamCard({ id, mode, enabled, hidden = false, locked, busy, onActivate, onDeactivate }: {
  id: string; mode: MainWamMode; enabled: boolean; hidden?: boolean; locked: boolean; busy: boolean;
  onActivate: () => void; onDeactivate: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const live = !hidden && mode === "semua" && enabled;
  return <Card title="Alamat /wam (gantikan Pra WAM)" id={id}>
    <p className={css.note}>
      Selama belum diaktifkan, <code>/wam</code> menjalankan Pra WAM dan <code>/wam2026</code> dipakai untuk menguji WAM 2026.
      Saat diaktifkan, WAM 2026 langsung menempati <code>/wam</code> (aplikasi terpasang di HP karyawan tetap berjalan utuh), halaman Pra WAM disembunyikan,
      tautan <code>/wam2026</code> dialihkan ke <code>/wam</code>, dan Admin Pra WAM serta Admin WAM 2026 tetap terpisah.
    </p>
    {live && <Notice tone="info">WAM 2026 sedang aktif menggantikan Pra WAM di /wam. Halaman lama Pra WAM disembunyikan dan /wam2026 dialihkan otomatis ke /wam.</Notice>}
    {enabled && hidden && <Notice tone="info">Penggantian /wam sudah disiapkan, tetapi WAM 2026 masih tersembunyi di Super admin → Halaman utama. Tampilkan di sana agar /wam langsung beralih.</Notice>}
    {enabled && !hidden && mode !== "semua" && <Notice tone="info">Penggantian /wam aktif setelah Mode acara menjadi WAM 2026 (semua).</Notice>}
    {confirming && !enabled && <Notice tone="warning" role="alert">Mengaktifkan ini akan mengubah mode ke WAM 2026 (semua), menggantikan isi /wam dengan WAM 2026, dan mengalihkan /wam2026 ke /wam. Lanjutkan?</Notice>}
    <div className={css.actions}>
      {!enabled ? (
        <>
          <ConsoleButton variant="primary" disabled={locked || busy} onClick={() => { if (!confirming) { setConfirming(true); return; } setConfirming(false); onActivate(); }}>
            {busy ? "Menyimpan…" : confirming ? "Ya, gantikan Pra WAM di /wam" : "Aktifkan di /wam"}
          </ConsoleButton>
          {confirming && <ConsoleButton disabled={locked || busy} onClick={() => setConfirming(false)}>Batal</ConsoleButton>}
        </>
      ) : (
        <ConsoleButton disabled={locked || busy} onClick={() => { setConfirming(false); onDeactivate(); }}>
          {busy ? "Menyimpan…" : "Kembalikan Pra WAM di /wam"}
        </ConsoleButton>
      )}
    </div>
  </Card>;
}

/**
 * Admin WAM 2026 → Pengaturan: Mode demo (every screen with sample data, to try the app in a phone
 * before the event) and the note on who is panitia. Mode demo is a flag in the settings row
 * (module_config.demo): it changes only what the app draws, never what is saved (docs/main-wam/KONTRAK.md §12).
 */
export function DemoCard({ id, enabled, locked, busy, onSave }: { id: string; enabled: boolean; locked: boolean; busy: boolean; onSave: (next: boolean) => void }) {
  return <Card title="Mode demo" id={id}>
    <ul className={css.rows}>
      <li className={css.row}>
        <span className={css.rowText}>
          <span id={`${id}-label`}>Mode demo (data contoh)</span>
          <span id={`${id}-hint`}>Menampilkan semua layar dengan data contoh untuk dicoba. Data nyata tidak diubah. Matikan sebelum acara.</span>
        </span>
        <label className={css.switch}>
          <input type="checkbox" role="switch" checked={enabled} disabled={locked || busy} aria-labelledby={`${id}-label`} aria-describedby={`${id}-hint`} onChange={change => onSave(change.target.checked)} />
          <span className={css.track} aria-hidden />
        </label>
      </li>
    </ul>
    <p className={css.note}>
      Saat menyala: semua modul tampil menyala (pilihan di kartu Modul tidak berubah), dan data contoh mengisi layar yang datanya masih kosong.
      Penguji (Panitia WAM dan daftar penguji) mendapat pilihan Lihat sebagai di Saya: Peserta, Panitia, atau BOD. Aksi saat melihat sebagai peran lain, atau selama rundown masih kosong, tidak disimpan.
    </p>
    {enabled && <Notice tone="warning">Mode demo menyala. Peserta dan penguji melihat banner Mode demo, dan layar yang datanya kosong memakai data contoh. Matikan sebelum acara.</Notice>}
  </Card>;
}

export function CommitteeCard({ id }: { id: string }) {
  return <Card title="Siapa panitia?" id={id}>
    <p className={css.note}>Atur di Panitia WAM. Panitia dan admin Pra WAM tidak otomatis menjadi panitia acara WAM. Penguji tambahan dipilih di sini.</p>
    <div className={css.actions}>
      <ConsoleButtonLink href={mainWamAdminPath.committee} icon={<Users size={16} aria-hidden />}>Buka Panitia WAM</ConsoleButtonLink>
    </div>
  </Card>;
}
