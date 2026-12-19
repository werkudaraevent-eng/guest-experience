"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Banner, Chip, Ikon, Skeleton, TombolTautan } from "../../../ui";
import { teks } from "../../../theme/Tema";
import { DASBOR_KARBON, FAKTOR_EMISI, KARBON_RANI, KATALOG_EMISI, LANGKAH_KECIL, TEKS_KEADAAN_KARBON, type IdBagianKarbon } from "../../../data/karbon";
import { Bilah, Lipat, RUTE_KARBON, TautanPanduan, WARNA_BAGIAN, gabung } from "./bagian";
import { ISIAN_AWAL, catatanKamar, catatanPerjalanan, hitungKarbon, teksKg, useIsianKarbon, type HasilKarbon } from "./hitung";
import { JUDUL_HALAMAN, TEKS_HALAMAN, TEKS_TUR, TUR, pembanding, type SorotTur } from "./teks-karbon";
import s from "./karbon.module.css";

/*
 * Jejak karbon peserta (desain halaman 14), disederhanakan 19 Des atas permintaan pemilik: satu angka total,
 * empat baris rincian, tombol Isi perjalananmu (isian peserta di IsiKarbon.tsx). Ubin enam kotak dan paragraf
 * asal angka yang berulang dibuang.
 * [81741] baca saja, [45535] rincian dan langkah kecil, [45606] Detail keseluruhan terbuka,
 * [45669] Katalog emisi terbuka, [47292] offline, tur [46698] [46795] [46892] [46979].
 */

type Mode = "biasa" | "baca-saja" | "keseluruhan" | "katalog" | "offline";

const URUTAN: IdBagianKarbon[] = ["kamar", "makan", "perjalanan", "perangkat"];
const LABEL_BAGIAN: Record<IdBagianKarbon, string> = { kamar: "Kamar", makan: "Makan", perjalanan: "Perjalanan", perangkat: "Perangkat" };
const WARNA_SUMBER = [s["w-kamar"], s["w-perjalanan"], s["w-makan"]];

/** Angka halaman: dari isian peserta bila sudah disimpan, selain itu data panitia. */
function useAngka(bacaSaja: boolean) {
  const tersimpan = useIsianKarbon();
  const isian = bacaSaja ? null : tersimpan;
  const hasil = hitungKarbon(isian ?? ISIAN_AWAL);
  const total = Math.round(hasil.total);
  const catatan: Record<IdBagianKarbon, string> = {
    kamar: catatanKamar(isian ?? ISIAN_AWAL),
    makan: `${(isian ?? ISIAN_AWAL).porsi} porsi`,
    perjalanan: catatanPerjalanan(isian ?? ISIAN_AWAL),
    perangkat: TEKS_HALAMAN.perangkatCatatan,
  };
  return { isian, hasil, total, catatan };
}

function Sorot({ aktif, children }: { aktif: boolean; children: ReactNode }) {
  return aktif ? <div className={gabung(s.sorot, s.sasaran)} data-sorot="true">{children}</div> : <>{children}</>;
}

/** Satu angka total yang jelas, pembanding, dan asal angkanya dalam satu kalimat. */
function AngkaKamu({ total, dariIsian }: { total: number; dariIsian: boolean }) {
  return (
    <section className={s.kartu} aria-label="Angka kamu">
      <span className={gabung(teks.kicker, s.redup)}>{KARBON_RANI.label}</span>
      <div className={s.nilai}>
        <span className={teks.numeralL}>{total}</span>
        <span className={gabung(teks.bodyS, s.satuan)}>{KARBON_RANI.satuan}</span>
      </div>
      <p className={teks.title}>{pembanding(total, DASBOR_KARBON.rataRataKg)}</p>
      <p className={gabung(teks.bodyS, s.redup)}>{TEKS_HALAMAN.rataRata130} {dariIsian ? TEKS_HALAMAN.dariIsianmu : TEKS_HALAMAN.dariPanitia}</p>
    </section>
  );
}

/** Empat baris: satu bilah bertumpuk, lalu nama, kg, dan catatan singkat per bagian. */
function Rincian({ hasil, catatan }: { hasil: HasilKarbon; catatan: Record<IdBagianKarbon, string> }) {
  const label = URUTAN.map((id) => `${LABEL_BAGIAN[id]} ${teksKg(hasil[id])}`).join(", ");
  return (
    <section className={s.kartu} aria-label={TEKS_HALAMAN.rincianJudul}>
      <div className={s.bilahBagian} role="img" aria-label={label}>
        {URUTAN.map((id) => <span key={id} className={WARNA_BAGIAN[id]} style={{ width: `${(hasil[id] / hasil.total) * 100}%` }} />)}
      </div>
      <div className={s.daftarRincian}>
        {URUTAN.map((id) => (
          <div key={id} className={s.barisRincian}>
            <span className={gabung(s.penanda, WARNA_BAGIAN[id])} aria-hidden />
            <span className={s.teksRincian}>
              <span className={teks.title}>{LABEL_BAGIAN[id]}</span>
              <span className={gabung(teks.bodyS, s.redup)}>{catatan[id]}</span>
            </span>
            <span className={gabung(teks.title, s.kanan)}>{teksKg(hasil[id])}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function LangkahKecil() {
  return (
    <div className={s.daftar}>
      {LANGKAH_KECIL.map((l) => (
        <div key={l} className={s.barisDaftar}>
          <Ikon nama="leaf" className={s.ikonTinta} />
          <span className={teks.title}>{l}</span>
        </div>
      ))}
    </div>
  );
}

function Katalog() {
  return (
    <>
      <p className={teks.bodyM}>{KATALOG_EMISI.rumus}</p>
      <p className={gabung(teks.bodyS, s.redup)}>{KATALOG_EMISI.penjelasan}</p>
      <span className={gabung(teks.kicker, s.redup)}>{TEKS_HALAMAN.faktorCaption}</span>
      <div className={s.faktor}>
        {FAKTOR_EMISI.map((f) => (
          <div key={f.nama} className={s.barisFaktor}>
            <span>
              <span className={teks.title}>{f.nama}</span>
              <span className={gabung(teks.bodyS, s.redup)}>{f.satuan}</span>
            </span>
            <span className={gabung(teks.title, s.kanan)}>{f.teksNilai}</span>
          </div>
        ))}
      </div>
      <div className={s.sumber}>
        <span className={gabung(teks.kicker, s.redup)}>{TEKS_HALAMAN.sumberCaption}</span>
        <p className={gabung(teks.bodyS, s.rujukan)}>{KATALOG_EMISI.sumber}</p>
      </div>
      <div className={s.perluDicek}>
        <Chip nada="peringatan">{TEKS_HALAMAN.perluDicek}</Chip>
        <p className={gabung(teks.bodyS, s.redup)}>{KATALOG_EMISI.perluDicek}</p>
      </div>
    </>
  );
}

function BilahSumber({ bagian, label }: { bagian: { persen: number; kelas: string }[]; label: string }) {
  return (
    <div className={s.bilahBagian} role="img" aria-label={label}>
      {bagian.map((b, i) => <span key={i} className={b.kelas} style={{ width: `${b.persen}%` }} />)}
    </div>
  );
}

function DetailKeseluruhan({ buka, onUbah, katalogBuka, onKatalog, jejakmu }: { buka: boolean; onUbah: (b: boolean) => void; katalogBuka: boolean; onKatalog: (b: boolean) => void; jejakmu: number }) {
  const d = DASBOR_KARBON;
  const statistik = [
    { nilai: d.teksTotal, label: TEKS_HALAMAN.totalAcara },
    { nilai: String(d.jumlahPeserta), label: TEKS_HALAMAN.jumlahPeserta },
    { nilai: d.teksRataRata, label: TEKS_HALAMAN.rataRata },
    { nilai: `${jejakmu} kg`, label: TEKS_HALAMAN.jejakmu },
  ];
  return (
    <Lipat id="detail-keseluruhan" judul={d.judul} sub={d.subjudul} buka={buka} onUbah={onUbah}>
      <div className={s.statistik}>
        {statistik.map((st) => (
          <div key={st.label}>
            <span className={teks.numeralS}>{st.nilai}</span>
            <span className={gabung(teks.bodyS, s.redup)}>{st.label}</span>
          </div>
        ))}
      </div>
      <span className={gabung(teks.kicker, s.redup)}>{TEKS_HALAMAN.perSumber}</span>
      <BilahSumber label="Hotel 73%, Perjalanan 9%, Makan 18%" bagian={d.perSumber.map((p, i) => ({ persen: p.persen, kelas: WARNA_SUMBER[i] }))} />
      <div className={s.perSumber}>
        {d.perSumber.map((p, i) => (
          <div key={p.label} className={s.judulBagian}>
            <span className={gabung(s.penanda, WARNA_SUMBER[i])} aria-hidden />
            <span className={teks.title}>{p.label}</span>
            <span className={gabung(teks.bodyS, s.redup)}>{p.teks}</span>
          </div>
        ))}
      </div>
      <Lipat id="katalog-emisi" judul={KATALOG_EMISI.judul} sub={KATALOG_EMISI.subjudul} buka={katalogBuka} onUbah={onKatalog}>
        <Katalog />
      </Lipat>
    </Lipat>
  );
}

function KartuTur({ langkah }: { langkah: number }) {
  const t = TUR[langkah - 1];
  const akhir = langkah === TUR.length;
  return (
    <aside className={s.tur} aria-label="Tur Jejak karbon" aria-live="polite">
      <div className={s.turKepala}>
        <span className={teks.kicker}>{TEKS_TUR.label}</span>
        <span className={gabung(teks.bodyS, s.redup)}>{langkah} dari {TUR.length}</span>
      </div>
      <div className={s.titik} aria-hidden>
        {TUR.map((_, i) => <span key={i} data-isi={i < langkah} />)}
      </div>
      <h2 className={teks.heading2}>{t.judul}</h2>
      <p className={gabung(teks.bodyM, s.redup)}>{t.isi}</p>
      <div className={s.duaTombol}>
        <TombolTautan href={RUTE_KARBON.utama} varian="quiet">{TEKS_TUR.lewati}</TombolTautan>
        <TombolTautan href={akhir ? RUTE_KARBON.utama : RUTE_KARBON.tur(langkah + 1)}>{akhir ? TEKS_TUR.selesai : TEKS_TUR.berikutnya}</TombolTautan>
      </div>
    </aside>
  );
}

function HalamanJejak({ mode = "biasa", tur }: { mode?: Mode; tur?: number }) {
  const [detailBuka, setDetailBuka] = useState(mode === "keseluruhan" || mode === "katalog");
  const [katalogBuka, setKatalogBuka] = useState(mode === "katalog");
  const akar = useRef<HTMLDivElement>(null);
  const sorot: SorotTur | null = tur ? TUR[tur - 1].sorot : null;
  const bacaSaja = mode === "baca-saja";
  const { isian, hasil, total, catatan } = useAngka(bacaSaja);

  useEffect(() => {
    const id = mode === "katalog" ? "katalog-emisi" : mode === "keseluruhan" ? "detail-keseluruhan" : null;
    const sasaran = sorot === "rincian" || sorot === "panduan" ? akar.current?.querySelector<HTMLElement>("[data-sorot]") : id ? akar.current?.querySelector<HTMLElement>(`#${id}`) : null;
    sasaran?.scrollIntoView?.({ block: "start" });
  }, [mode, sorot]);

  return (
    <div className={s.halaman} ref={akar}>
      <Bilah judul={JUDUL_HALAMAN} />
      {mode === "offline" ? <Banner jenis="offline">{TEKS_KEADAAN_KARBON.offline}</Banner> : null}
      <Sorot aktif={sorot === "angka"}><AngkaKamu total={total} dariIsian={Boolean(isian)} /></Sorot>
      {bacaSaja ? null : (
        <Sorot aktif={sorot === "isi"}>
          <TombolTautan href={RUTE_KARBON.isi} varian={isian ? "secondary" : "primary"} ikon="pencil-simple" penuh>
            {isian ? TEKS_HALAMAN.ubahTombol : TEKS_HALAMAN.isiTombol}
          </TombolTautan>
        </Sorot>
      )}
      <h2 className={teks.heading2}>{TEKS_HALAMAN.rincianJudul}</h2>
      <Sorot aktif={sorot === "rincian"}><Rincian hasil={hasil} catatan={catatan} /></Sorot>
      <h2 className={teks.heading2}>{TEKS_HALAMAN.langkahJudul}</h2>
      <LangkahKecil />
      <DetailKeseluruhan buka={detailBuka} onUbah={setDetailBuka} katalogBuka={katalogBuka} onKatalog={setKatalogBuka} jejakmu={total} />
      <Sorot aktif={sorot === "panduan"}><TautanPanduan teksJudul={TEKS_HALAMAN.tautanPanduan} /></Sorot>
      {tur ? <KartuTur langkah={tur} /> : null}
    </div>
  );
}

export function JejakKarbon() {
  return <HalamanJejak />;
}
/** [81741] Terisi panitia, baca saja: tanpa tombol isi, selalu data panitia. */
export function JejakKarbonBacaSaja() {
  return <HalamanJejak mode="baca-saja" />;
}
export function JejakKarbonKeseluruhan() {
  return <HalamanJejak mode="keseluruhan" />;
}
export function JejakKarbonKatalog() {
  return <HalamanJejak mode="katalog" />;
}
export function JejakKarbonOffline() {
  return <HalamanJejak mode="offline" />;
}
/** Rute `tur/1` sampai `tur/4`, satu komponen per langkah. */
export const TUR_PER_LANGKAH = TUR.map((_, i) => {
  const Layar = () => <HalamanJejak tur={i + 1} />;
  Layar.displayName = `JejakKarbonTur${i + 1}`;
  return Layar;
});

/** [47076] Memuat: skeleton per bagian, bukan pemutar. */
export function JejakKarbonMemuat() {
  return (
    <div className={s.halaman}>
      <Bilah judul={JUDUL_HALAMAN} />
      <div className={s.kartu} role="status" aria-label="Memuat Jejak karbon">
        <Skeleton lebar={80} batang />
        <Skeleton lebar={160} tinggi={32} />
        <Skeleton lebar={240} batang />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className={s.skeletonBaris} aria-hidden>
          <Skeleton lebar={40} tinggi={40} bulat />
          <div className={s.skeletonTeks}>
            <Skeleton lebar="60%" batang />
            <Skeleton lebar="40%" batang />
          </div>
        </div>
      ))}
    </div>
  );
}

/** [47101] Menunggu data. */
export function JejakKarbonMenunggu() {
  return (
    <div className={s.halaman}>
      <Bilah judul={JUDUL_HALAMAN} />
      <section className={s.kosong}>
        <span className={s.lingkar} aria-hidden><Ikon nama="hourglass-medium" ukuran={32} /></span>
        <h2 className={teks.heading2}>{TEKS_KEADAAN_KARBON.menungguJudul}</h2>
        <p className={gabung(teks.bodyM, s.redup)}>{TEKS_KEADAAN_KARBON.menungguTeks}</p>
      </section>
      <TautanPanduan teksJudul={TEKS_HALAMAN.tautanPanduan} />
    </div>
  );
}
