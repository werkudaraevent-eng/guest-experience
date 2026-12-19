"use client";

import type { CSSProperties, ReactNode } from "react";
import { cariKelompok, KARAOKE_INFO, type IdKelompok, type KriteriaSlider } from "../../../data";
import { teks } from "../../../theme/Tema";
import { LencanaKelompok, Sheet, Tombol, TopBar } from "../../../ui";
import { IkonGame, type NamaIkonGame } from "./ikon-lokal";
import { batasiNilai, persenSuara, type BarisUrutan, type KeadaanUrutan } from "./penilaian";
import { TEKS_PENILAIAN } from "./teks-lokal";
import s from "./bersama.module.css";

const gabung = (...k: (string | false | undefined)[]) => k.filter(Boolean).join(" ");

/** Top bar game: Kembali, judul, dan tombol info opsional (membuka sheet aturan). */
export function TopBarGame({ judul, onInfo, labelInfo = TEKS_PENILAIAN.cara }: { judul: string; onInfo?: () => void; labelInfo?: string }) {
  return (
    <TopBar
      judul={judul}
      aksi={onInfo ? (
        <button type="button" className={s.tombolInfo} aria-label={labelInfo} onClick={onInfo}>
          <IkonGame nama="info" />
        </button>
      ) : undefined}
    />
  );
}

export type NadaChip = "primary" | "krem" | "kremRedup" | "sukses";

/** Chip status desain: tinggi 32, ikon 24, label 12. */
export function ChipGame({ nada, ikon, children }: { nada: NadaChip; ikon: NamaIkonGame; children: ReactNode }) {
  return (
    <span className={s.chip} data-nada={nada}>
      <IkonGame nama={ikon} />
      {children}
    </span>
  );
}

/** Kartu penampilan di atas penilaian: chip, lencana 48, nama kelompok Heading 1, info. */
export function KartuPenampilan({ chip, kelompok, nama, info }: { chip: string; kelompok: IdKelompok; nama: string; info: string }) {
  return (
    <section className={s.kartu} aria-label={nama}>
      <ChipGame nada="primary" ikon="timer">{chip}</ChipGame>
      <div className={s.tim}>
        <span className={s.lencanaBesar}><LencanaKelompok kelompok={cariKelompok(kelompok)} ukuran={48} /></span>
        <h2 className={teks.heading1}>{nama}</h2>
      </div>
      <p className={gabung(teks.bodyS, s.redup)}>{info}</p>
    </section>
  );
}

/** Bilah persen suara masuk. */
export function BilahSuara({ masuk, dari, label }: { masuk: number; dari: number; label: string }) {
  const persen = persenSuara(masuk, dari);
  return (
    <div className={s.bilah} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={persen}>
      <span style={{ width: `${persen}%` }} />
    </div>
  );
}

/** Kartu penghitung SUARA MASUK: angka 56, satuan, bilah, chip BOD opsional, catatan. */
export function PenghitungSuara({ eyebrow, masuk, dari, satuan, bod, catatan }: { eyebrow: string; masuk: number; dari: number; satuan: string; bod?: string; catatan: string }) {
  return (
    <section className={s.kartu} aria-label={eyebrow}>
      <p className={gabung(teks.kicker, s.eyebrow)}>{eyebrow}</p>
      <div className={s.angka}>
        <span className={s.angkaBesar}>{masuk}</span>
        <span className={gabung(teks.bodyS, s.satuan)}>{satuan}</span>
      </div>
      <BilahSuara masuk={masuk} dari={dari} label={`${masuk} ${satuan}`} />
      {bod ? <ChipGame nada="sukses" ikon="check-circle">{bod}</ChipGame> : null}
      <p className={gabung(teks.bodyS, s.redup)}>{catatan}</p>
    </section>
  );
}

/**
 * Kartu satu kriteria: judul, keterangan, nilai 40 (atau Belum dipilih), slider 0 sampai 100, ketuk cepat 50/70/85/100.
 * Slider adalah input range asli (bisa digeser, diketuk, dan diatur dengan panah keyboard).
 */
export function KartuKriteria({ kriteria, nilai, onUbah }: { kriteria: Pick<KriteriaSlider, "id" | "judul" | "keterangan" | "penanda">; nilai: number | null; onUbah: (n: number) => void }) {
  const kosong = nilai === null;
  const tampil = nilai ?? 50;
  const gaya = { "--isi": kosong ? "0%" : `${tampil}%` } as CSSProperties;
  return (
    <section className={s.kartu} aria-label={kriteria.judul}>
      <div className={s.kepala}>
        <div className={s.kepalaTeks}>
          <h3 className={s.kriteria}>{kriteria.judul}</h3>
          <p className={gabung(teks.bodyS, s.redup)}>{kriteria.keterangan}</p>
        </div>
        {kosong ? <span className={gabung(teks.titleS, s.belum)}>{TEKS_PENILAIAN.belum}</span> : <span className={s.nilaiAngka}>{nilai}</span>}
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={tampil}
        data-kosong={kosong}
        className={s.range}
        style={gaya}
        aria-label={kriteria.judul}
        aria-valuetext={kosong ? TEKS_PENILAIAN.belum : String(tampil)}
        onChange={(e) => onUbah(batasiNilai(Number(e.currentTarget.value)))}
        onClick={(e) => { if (kosong) onUbah(batasiNilai(Number(e.currentTarget.value))); }}
      />
      <div className={gabung(teks.bodyS, s.skala)} aria-hidden><span>0</span><span>100</span></div>
      <div className={s.ketuk}>
        {kriteria.penanda.map((p) => (
          <button key={p} type="button" aria-pressed={nilai === p} aria-label={`${kriteria.judul} ${p}`} onClick={() => onUbah(p)}>{p}</button>
        ))}
      </div>
      {kosong ? <p className={gabung(teks.bodyS, s.redup)}>{TEKS_PENILAIAN.petunjukKosong}</p> : null}
    </section>
  );
}

/** Kaki kirim: rata-rata (atau keterangan) dan tombol kirim, menempel di bawah. */
export function KakiKirim({ rata, label, tombol, aktif, onKirim }: { rata: number | null; label: string; tombol: string; aktif: boolean; onKirim: () => void }) {
  return (
    <div className={s.kaki}>
      <div className={s.rata}>
        <span className={teks.bodyS}>{label}</span>
        {rata !== null ? <span className={s.rataAngka} aria-label={`${label} ${rata}`}>{rata}</span> : null}
      </div>
      <Tombol penuh disabled={!aktif} onClick={onKirim}>{tombol}</Tombol>
    </div>
  );
}

const IKON_ATURAN: NamaIkonGame[] = ["sliders-horizontal", "shield-check", "users-three", "lock-simple"];

/** Sheet Cara penilaian (75283). Judul baris = kalimat pertama aturan, isi = sisanya. Label DRAF tersembunyi di desain. */
export function SheetCaraPenilaian({ terbuka, onTutup }: { terbuka: boolean; onTutup: () => void }) {
  return (
    <Sheet terbuka={terbuka} onTutup={onTutup} judul={TEKS_PENILAIAN.cara} varian="formulir" aksi={<Tombol penuh onClick={onTutup}>{TEKS_PENILAIAN.mengerti}</Tombol>}>
      <ul className={s.aturan} style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {KARAOKE_INFO.aturan.map((a, i) => {
          const titik = a.indexOf(". ");
          return (
            <li key={a} className={s.aturanBaris}>
              <span className={s.aturanIkon}><IkonGame nama={IKON_ATURAN[i] ?? "info"} /></span>
              <span className={s.aturanTeks}>
                <span className={teks.titleS}>{a.slice(0, titik)}</span>
                <span className={gabung(teks.bodyS, s.redup)}>{a.slice(titik + 2)}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

const IKON_URUTAN: Record<KeadaanUrutan, { ikon: NamaIkonGame; kelas?: string }> = {
  selesai: { ikon: "check-circle", kelas: s.ikonSukses },
  dinilai: { ikon: "timer", kelas: s.ikonDalam },
  kelompokmu: { ikon: "users-three", kelas: s.redup },
  menunggu: { ikon: "hourglass-medium", kelas: s.redup },
};

/** Daftar Urutan tampil (P03, P03b): nomor 28, lencana 40, nama, status berikon. */
export function DaftarUrutan({ baris }: { baris: BarisUrutan[] }) {
  return (
    <section aria-labelledby="urutan-tampil" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <h2 id="urutan-tampil" className={s.subjudul}>Urutan tampil</h2>
      <ol className={s.daftar}>
        {baris.map((b) => {
          const k = cariKelompok(b.kelompok);
          const ikon = IKON_URUTAN[b.keadaan];
          return (
            <li key={b.urutan} className={s.urutan} data-keadaan={b.keadaan} aria-current={b.keadaan === "dinilai" ? "step" : undefined}>
              <span className={s.nomor} aria-hidden>{b.urutan}</span>
              <LencanaKelompok kelompok={k} />
              <span className={s.urutanTeks}>
                <span className={teks.title}>Kelompok {k.nama}</span>
                <span className={gabung(teks.bodyS, s.status)}>
                  <IkonGame nama={ikon.ikon} ukuran={16} className={ikon.kelas} />
                  <span>{b.status}</span>
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Banner abu krem berikon kunci (P03b). */
export function PesanKunci({ children }: { children: ReactNode }) {
  return (
    <div className={s.pesan} role="status">
      <IkonGame nama="lock-simple" />
      <p className={teks.bodyS}>{children}</p>
    </div>
  );
}

/** Kartu hijau terkirim rahasia (P03, P06): judul, isi, tombol ubah, batas waktu ubah. */
export function KartuTerkirim({ judul, isi, tombol, onUbah, batas }: { judul: string; isi: string; tombol: string; onUbah: () => void; batas: string }) {
  return (
    <section className={s.terkirim} role="status" aria-label={judul}>
      <div className={s.terkirimBaris}>
        <IkonGame nama="check-circle" className={s.ikonSukses} />
        <div>
          <p className={teks.title}>{judul}</p>
          <p className={teks.bodyS}>{isi}</p>
        </div>
      </div>
      <Tombol varian="secondary" penuh onClick={onUbah}>{tombol}</Tombol>
      <p className={teks.bodyS}>{batas}</p>
    </section>
  );
}

/** Ikon dalam lingkaran krem. */
export function IkonLingkar({ nama, ukuran = 40, warna }: { nama: NamaIkonGame; ukuran?: number; warna?: string }) {
  return (
    <span className={s.lingkar} style={{ width: ukuran, height: ukuran, color: warna }} aria-hidden>
      <IkonGame nama={nama} />
    </span>
  );
}

export { s as gayaBersama, gabung };
