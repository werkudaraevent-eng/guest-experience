"use client";

import { useState, type ChangeEvent } from "react";
import { LAYAR_PENGATURAN } from "../../../data/saya";
import { teks } from "../../../theme/Tema";
import { Ikon, Input, Tombol } from "../../../ui";
import { SheetLokal } from "./SheetLokal";
import { PLACEHOLDER_PASSWORD } from "./teks";
import s from "./pengaturan.module.css";

const T = LAYAR_PENGATURAN.gantiPassword;

/** Aturan password: minimal 8, ada angka atau simbol, berbeda dari password saat ini. */
export function cekAturan(saatIni: string, baru: string): boolean[] {
  return [baru.length >= 8, /[^A-Za-z]/.test(baru), baru.length > 0 && baru !== saatIni];
}

type Isi = { saatIni: string; baru: string; ulangi: string };

/**
 * Sheet Ganti password: [39575] kosong, [39751] galat ulangan belum sama.
 * Simpan aktif hanya bila ketiga kolom terisi, semua aturan lolos, dan ulangan sama. Tidak ada yang dikirim (data dummy).
 */
export function SheetPassword({ terbuka, onTutup, onSimpan, isiAwal }: { terbuka: boolean; onTutup: () => void; onSimpan: () => void; isiAwal?: Isi }) {
  const [isi, setIsi] = useState<Isi>(isiAwal ?? { saatIni: "", baru: "", ulangi: "" });
  const [ulangiDisentuh, setUlangiDisentuh] = useState(Boolean(isiAwal));
  const aturan = cekAturan(isi.saatIni, isi.baru);
  const sama = isi.ulangi === isi.baru;
  const galatUlangi = ulangiDisentuh && isi.ulangi.length > 0 && !sama ? T.galatUlangi : undefined;
  const bisaSimpan = isi.saatIni.length > 0 && aturan.every(Boolean) && sama && isi.ulangi.length > 0;
  const ubah = (k: keyof Isi) => (e: ChangeEvent<HTMLInputElement>) => setIsi((v) => ({ ...v, [k]: e.target.value }));

  return (
    <SheetLokal terbuka={terbuka} onTutup={onTutup} judul={T.judul}>
      <form
        className={s.kolom}
        onSubmit={(e) => {
          e.preventDefault();
          if (bisaSimpan) onSimpan();
        }}
      >
        <Input label={T.kolom[0]} type="password" autoComplete="current-password" placeholder={PLACEHOLDER_PASSWORD[0]} value={isi.saatIni} onChange={ubah("saatIni")} />
        <Input label={T.kolom[1]} type="password" autoComplete="new-password" placeholder={PLACEHOLDER_PASSWORD[1]} value={isi.baru} onChange={ubah("baru")} />
        <Input
          label={T.kolom[2]} type="password" autoComplete="new-password" placeholder={PLACEHOLDER_PASSWORD[2]} value={isi.ulangi}
          onChange={ubah("ulangi")} onBlur={() => setUlangiDisentuh(true)} galat={galatUlangi}
        />
        <ul className={s.aturan} aria-label="Aturan password">
          {T.aturan.map((a, i) => (
            <li key={a} className={aturan[i] ? s.aturanLolos : s.aturanBelum}>
              <Ikon nama={aturan[i] ? "check-circle" : "x"} label={aturan[i] ? "Terpenuhi" : "Belum terpenuhi"} />
              <span className={teks.bodyS}>{a}</span>
            </li>
          ))}
        </ul>
        <p className={`${teks.bodyS} ${s.info}`}>{T.petunjuk}</p>
        <Tombol type="submit" penuh disabled={!bisaSimpan}>{T.simpan}</Tombol>
      </form>
    </SheetLokal>
  );
}
