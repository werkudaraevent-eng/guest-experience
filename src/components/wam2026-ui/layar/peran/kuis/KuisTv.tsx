"use client";

import { useEffect, useState } from "react";
import { KUIS_SOAL_CONTOH } from "../../../data/game-kuis";
import { cariKelompok } from "../../../data/orang";
import type { IdKelompok } from "../../../data/types";
import { Ikon } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { LayarLebar } from "../bersama/LayarLebar";
import {
  JUARA_TV, LANGKAH_GABUNG, LOBI_TV, LOBI_TV_MASUK, LOBI_TV_PENUH, PAPAN_SKOR_SUB, PAPAN_SKOR_TV,
  SEBARAN_ANGGOTA, SEBARAN_CATATAN, SOAL_KENDALI,
} from "./data-lokal";
import s from "./kuis-tv.module.css";

/*
 * Kuis live di layar TV 1920 x 1080 (halaman 28, 43731 sampai 44312). Isi disusun pada ukuran desain.
 * Layar TV hanya menampilkan; MC mengendalikan dari Kendali kuis di HP panitia.
 * Hitung mundur berjalan 3, 2, 1 lalu soal tampil.
 */

export type TahapTv = "lobi" | "level" | "hitung" | "soal" | "waktu-habis" | "sebaran" | "skor" | "juara" | "dijeda" | "dibatalkan";

const BENTUK = { bulat: s.bulat, kotak: s.kotak, lengkung: s.lengkung } as const;

function Lencana({ id, ukuran }: { id: IdKelompok; ukuran: 48 | 56 | 64 | 72 }) {
  const k = cariKelompok(id);
  return (
    <span
      className={`${s.lencana} ${BENTUK[k.bentuk]}`}
      data-ukuran={ukuran}
      style={{ background: k.warnaHex, width: ukuran, height: ukuran }}
      role="img"
      aria-label={`Kelompok ${k.nomor} ${k.nama}`}
    >
      {k.nomor}
    </span>
  );
}

function Tingkat({ isi }: { isi: number }) {
  return (
    <span className={s.tingkat} aria-hidden>
      {[0, 1, 2, 3].map((i) => <span key={i} data-isi={i < isi ? "true" : undefined} />)}
    </span>
  );
}

function Kepala({ pil }: { pil: "lobi" | "soal-1" | "soal-7" | "kelompok" }) {
  return (
    <header className={s.kepala}>
      <div className={s.merek}>
        <span className={s.tanda} aria-hidden><Ikon nama="target" ukuran={32} /></span>
        <span className={s.merekTeks}>Kuis live WAM</span>
      </div>
      <div className={s.pilBaris}>
        {pil === "lobi" ? <span className={s.pil}>Lobi terbuka</span> : null}
        {pil === "kelompok" ? <span className={s.pil}>6 kelompok</span> : null}
        {pil === "soal-1" || pil === "soal-7" ? (
          <>
            <span className={s.pil}><Tingkat isi={pil === "soal-1" ? 1 : 2} />{pil === "soal-1" ? "Mudah" : "Sedang"}</span>
            <span className={s.pil}>{pil === "soal-1" ? "Soal 1 dari 18" : "Soal 7 dari 18"}</span>
            <span className={s.pil}>60 anggota</span>
          </>
        ) : null}
      </div>
    </header>
  );
}

function Lobi() {
  return (
    <div className={s.lobi}>
      <div className={s.lobiKiri}>
        <p className={s.kickerTv}>AYO BERGABUNG</p>
        <h2 className={s.judul48}>Kuis WAM 2026</h2>
        <ol className={s.langkah}>
          {LANGKAH_GABUNG.map((l, i) => (
            <li key={l} className={s.langkahBaris}>
              <span className={s.nomorBulat}>{i + 1}</span>
              <span className={s.teks26}>{l}</span>
            </li>
          ))}
        </ol>
        <div className={s.hitungGabung}>
          <span className={s.angka120}>{LOBI_TV_MASUK}</span>
          <span className={s.teks32Redup}>dari 60 anggota sudah bergabung</span>
        </div>
        <ul className={s.terbaru} aria-label="Kelompok yang sudah penuh">
          {LOBI_TV_PENUH.map((id) => (
            <li key={id} className={s.terbaruBaris}>
              <Lencana id={id} ukuran={56} />
              <span className={s.teks24}>{cariKelompok(id).nama} sudah penuh</span>
            </li>
          ))}
        </ul>
      </div>
      <ul className={s.lobiKanan}>
        {LOBI_TV.map((g) => {
          const k = cariKelompok(g.kelompok);
          return (
            <li key={g.kelompok} className={s.kartuKelompok} data-sorot={g.sorot ? "true" : undefined}>
              <div className={s.kartuKelompokKepala}>
                <Lencana id={g.kelompok} ukuran={64} />
                <span className={s.teks26}>{k.nama}</span>
              </div>
              <div className={s.anggota}>
                <span className={s.titikAnggota} aria-hidden>
                  {Array.from({ length: g.dari }, (_, i) => <span key={i} data-isi={i < g.masuk ? "true" : undefined} />)}
                </span>
                <span className={s.teks24Redup}>{g.masuk} dari {g.dari}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function KartuLevel() {
  return (
    <div className={s.tengah}>
      <div className={s.kartuLevel}>
        <p className={s.teks32Redup}>Soal 1 dari 18</p>
        <p className={s.angka120}>Mudah</p>
        <span className={s.tingkatBesar} aria-hidden>
          {[0, 1, 2, 3].map((i) => <span key={i} data-isi={i < 1 ? "true" : undefined} />)}
        </span>
        <p className={s.teks32Redup}>15 detik per soal · benar 300 sampai 500 poin</p>
      </div>
      <p className={s.teks32Redup}>Bersiap. Tiap anggota menjawab di HP, skor tim adalah jumlah skor anggota.</p>
    </div>
  );
}

function HitungMundur({ angka }: { angka: number }) {
  return (
    <div className={s.tengah}>
      <p className={s.teks52Redup}>Soal 7 dibuka dalam</p>
      <p className={s.angka280} aria-live="polite">{angka}</p>
    </div>
  );
}

type ModeSoal = "berjalan" | "habis" | "sebaran" | "dijeda";

function Soal({ mode }: { mode: ModeSoal }) {
  const detik = mode === "berjalan" || mode === "dijeda" ? KUIS_SOAL_CONTOH.sisaDetik : 0;
  const terjawab = mode === "habis" ? 58 : SOAL_KENDALI.terjawab;
  // Bilah waktu desain: 1104 dari 1840 px saat 14 detik, kosong saat 0.
  const sisa = detik > 0 ? (1104 / 1840) * 100 : 0;
  return (
    <div className={s.soal}>
      <div className={s.soalBaris}>
        <h2 className={s.judul52}>{SOAL_KENDALI.teks}</h2>
        <div className={s.waktu}>
          <span className={s.angka72}>{detik}</span>
          <span className={s.satuan}>detik</span>
        </div>
      </div>
      <div className={s.jalur} aria-hidden><span style={{ width: `${sisa}%` }} /></div>
      <ul className={s.opsiGrid}>
        {KUIS_SOAL_CONTOH.opsi.map((o) => {
          const benar = o.huruf === KUIS_SOAL_CONTOH.jawaban;
          const nada = mode === "sebaran" ? (benar ? "benar" : "redup") : mode === "habis" ? "redup" : undefined;
          return (
            <li key={o.huruf} className={s.opsi} data-nada={nada}>
              <span className={s.huruf}>{o.huruf}</span>
              <div className={s.opsiIsi}>
                <span className={s.judul52}>{o.teks}</span>
                {mode === "sebaran" ? (
                  <span className={s.sebaran} data-benar={benar ? "true" : undefined} aria-hidden>
                    <span style={{ width: `${o.persen}%` }} />
                  </span>
                ) : null}
              </div>
              {mode === "sebaran" ? (
                <div className={s.angkaSebaran}>
                  <span className={s.teks36}>{o.persen}%</span>
                  <span className={s.teks22}>{SEBARAN_ANGGOTA[o.huruf]} anggota</span>
                </div>
              ) : null}
              {mode === "sebaran" && benar ? (
                <span className={s.benar}><Ikon nama="check-circle" ukuran={40} />Benar</span>
              ) : null}
            </li>
          );
        })}
      </ul>
      {mode === "sebaran" ? (
        <div className={s.catatanSebaran}>
          <div>
            <p className={s.tertipu}>{SEBARAN_CATATAN.tertipu}</p>
            <p className={s.teks32Redup}>{SEBARAN_CATATAN.benar}</p>
          </div>
          <div className={s.catatanKanan}>
            <p className={s.tercepat}><Lencana id={SEBARAN_CATATAN.tercepatKelompok} ukuran={48} />{SEBARAN_CATATAN.tercepat}</p>
            <p className={s.teks24Redup}>{SEBARAN_CATATAN.jumlah}</p>
          </div>
        </div>
      ) : (
        <div className={s.terjawab}>
          <p className={s.terjawabTeks}><span className={s.teks36}>{terjawab}</span><span className={s.teks32Redup}>dari 60 sudah menjawab</span></p>
          <div className={s.jalur} aria-hidden><span style={{ width: `${(terjawab / 60) * 100}%` }} /></div>
        </div>
      )}
      {mode === "habis" ? <div className={s.lapisTengah}><p className={s.kotakHabis}>Waktu habis</p></div> : null}
    </div>
  );
}

function PapanSkor() {
  return (
    <div className={s.papan}>
      <div>
        <h2 className={s.judul52}>Papan skor</h2>
        <p className={s.teks32Redup}>{PAPAN_SKOR_SUB}</p>
      </div>
      <ol className={s.daftarSkor}>
        {PAPAN_SKOR_TV.map((b, i) => {
          const k = cariKelompok(b.kelompok);
          return (
            <li key={b.kelompok} className={s.barisSkor} data-teratas={i === 0 ? "true" : undefined}>
              <span className={s.urut}>{i + 1}</span>
              <Lencana id={b.kelompok} ukuran={48} />
              <span className={s.namaSkor}><span className={s.teks32}>{k.nama}</span><span className={s.teks24Redup}>10 anggota</span></span>
              <span className={s.jalurSkor} aria-hidden><span style={{ width: b.isi, background: b.warna ?? k.warnaHex }} /></span>
              <span className={s.tambah}>{b.tambah}</span>
              <span className={s.skor}>{b.skor}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Juara() {
  return (
    <div className={s.juara}>
      <div className={s.juaraJudul}>
        <h2 className={s.judul48}>Selamat untuk tiga kelompok juara</h2>
        <p className={s.teks32Redup}>Hadiah diumumkan saat Award Night.</p>
      </div>
      <ol className={s.podium}>
        {JUARA_TV.map((j) => {
          const k = cariKelompok(j.kelompok);
          return (
            <li key={j.juara} className={s.kolomJuara} data-juara={j.juara}>
              <div className={s.kartuJuara}>
                <Lencana id={j.kelompok} ukuran={72} />
                <p className={s.juaraLabel}>Juara {j.juara}</p>
                <p className={s.judul52}>{k.nama}</p>
                <p className={s.poinJuara}><span className={s.angka56}>{j.poin}</span><span className={s.teks32Redup}>poin · 10 anggota</span></p>
              </div>
              <div className={s.alas}><span className={s.angka120}>{j.juara}</span></div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const PIL: Record<TahapTv, "lobi" | "soal-1" | "soal-7" | "kelompok"> = {
  lobi: "lobi", level: "soal-1", hitung: "soal-7", soal: "soal-7", "waktu-habis": "soal-7", sebaran: "soal-7",
  skor: "kelompok", juara: "kelompok", dijeda: "soal-7", dibatalkan: "soal-7",
};

export function KuisTv({ awal = "lobi" }: PropsLayar & { awal?: TahapTv }) {
  const [tahap, setTahap] = useState<TahapTv>(awal);
  const [hitung, setHitung] = useState(3);

  useEffect(() => {
    if (tahap !== "hitung") return;
    const t = window.setTimeout(() => {
      if (hitung <= 1) setTahap("soal");
      else setHitung((n) => n - 1);
    }, 1000);
    return () => window.clearTimeout(t);
  }, [tahap, hitung]);

  return (
    <LayarLebar jenis="tv" label="Kuis live di layar TV">
      <div className={s.tv} data-redup={tahap === "dijeda" ? "true" : undefined}>
        <Kepala pil={PIL[tahap]} />
        {tahap === "lobi" ? <Lobi /> : null}
        {tahap === "level" ? <KartuLevel /> : null}
        {tahap === "hitung" ? <HitungMundur angka={hitung} /> : null}
        {tahap === "soal" ? <Soal mode="berjalan" /> : null}
        {tahap === "waktu-habis" ? <Soal mode="habis" /> : null}
        {tahap === "sebaran" ? <Soal mode="sebaran" /> : null}
        {tahap === "dijeda" ? <Soal mode="dijeda" /> : null}
        {tahap === "skor" ? <PapanSkor /> : null}
        {tahap === "juara" ? <Juara /> : null}
        {tahap === "dibatalkan" ? (
          <div className={s.tengah}>
            <span className={s.lingkarBatal} aria-hidden><Ikon nama="x" ukuran={64} /></span>
            <h2 className={s.judul52}>Soal 7 dibatalkan</h2>
            <p className={s.teks32Redup}>Soal ini tidak dinilai. Skor semua tim tetap seperti sebelum soal ini.</p>
          </div>
        ) : null}
      </div>
      {tahap === "dijeda" ? (
        <div className={s.lapisJeda}>
          <div className={s.kotakJeda} role="status">
            <span className={s.ikonJeda} aria-hidden><span /><span /></span>
            <div>
              <p className={s.angka120Gelap}>Dijeda</p>
              <p className={s.teks32Redup}>Waktu berhenti sebentar. MC akan melanjutkan.</p>
            </div>
          </div>
        </div>
      ) : null}
    </LayarLebar>
  );
}

export const KuisTvLevel = (p: PropsLayar) => <KuisTv {...p} awal="level" />;
export const KuisTvHitung = (p: PropsLayar) => <KuisTv {...p} awal="hitung" />;
export const KuisTvSoal = (p: PropsLayar) => <KuisTv {...p} awal="soal" />;
export const KuisTvWaktuHabis = (p: PropsLayar) => <KuisTv {...p} awal="waktu-habis" />;
export const KuisTvSebaran = (p: PropsLayar) => <KuisTv {...p} awal="sebaran" />;
export const KuisTvSkor = (p: PropsLayar) => <KuisTv {...p} awal="skor" />;
export const KuisTvJuara = (p: PropsLayar) => <KuisTv {...p} awal="juara" />;
export const KuisTvDijeda = (p: PropsLayar) => <KuisTv {...p} awal="dijeda" />;
export const KuisTvDibatalkan = (p: PropsLayar) => <KuisTv {...p} awal="dibatalkan" />;
