"use client";

import { useRouter } from "next/navigation";
import { cariKelompok, KARAOKE_LAYAR, KARAOKE_LIVE, KARAOKE_PENILAIAN_PENONTON, KARAOKE_URUTAN, cariOrang } from "../../../data";
import { app } from "../../rute";
import { DaftarUrutan, gayaBersama as s, KartuTerkirim, PenghitungSuara, TopBarGame } from "./bersama";
import { barisUrutan } from "./penilaian";
import { JUDUL_KARAOKE, POLA, TEKS_TERKIRIM } from "./teks-lokal";

/*
 * 75416 Karaoke P03 Terkirim rahasia dan urutan tampil. Penonton contoh Yoga (Coban Rondo).
 * Suara masuk naik satu sesudah kirim (41 jadi 42). Ubah penilaian membuka P02a terisi.
 */
export function TerkirimKaraoke() {
  const router = useRouter();
  const p = KARAOKE_PENILAIAN_PENONTON;
  const k = cariKelompok(p.kelompok);
  const kelompokmu = cariOrang(p.idOrang).kelompok ?? "coban-rondo";
  const baris = barisUrutan(KARAOKE_URUTAN, { dinilaiKe: KARAOKE_LIVE.urutan, kelompokmu, suaraSekarang: p.suaraSesudahKirim, ditutup: false });
  return (
    <div className={s.layar}>
      <TopBarGame judul={JUDUL_KARAOKE} />
      <div className={s.isi}>
        <KartuTerkirim
          judul={TEKS_TERKIRIM.judul}
          isi={`Untuk Kelompok ${k.nama} · ${p.jamKirim}`}
          tombol={TEKS_TERKIRIM.ubah}
          onUbah={() => router.push(app(POLA.karaokeTerisi))}
          batas={TEKS_TERKIRIM.batas}
        />
        <PenghitungSuara
          eyebrow={TEKS_TERKIRIM.suaraMasuk}
          masuk={p.suaraSesudahKirim}
          dari={KARAOKE_LIVE.penonton}
          satuan={TEKS_TERKIRIM.satuanPenonton(KARAOKE_LIVE.penonton)}
          bod={TEKS_TERKIRIM.bod}
          catatan={KARAOKE_LAYAR.selesai.teks}
        />
        <DaftarUrutan baris={baris} />
      </div>
    </div>
  );
}
