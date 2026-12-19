"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { RINCIAN_WLM_RANI } from "../../../data/klasemen";
import { cariOrang } from "../../../data/orang";
import {
  BATANG_HARI_RAMAI, KAKI_WRAPPED, KARTU_BAGIKAN, KOTAK_HADIR_RANI, SALAM_BOD_KEADAAN, WRAPPED_PENGANTAR,
} from "../../../data/wrapped";
import { teks } from "../../../theme/Tema";
import { Avatar, Banner, Chip, Ikon, Tombol } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { RUTE, app } from "../../rute";
import { KartuBagikan } from "./KartuBagikan";
import { SheetLokal } from "./SheetLokal";
import {
  ASET_WRAPPED, DURASI_VIDEO, JUDUL_UCAPAN, KARTU, LABEL_RINCIAN, RINCIAN_TEKS, bilahGelap, pilihKartu,
  type KartuWrapped, type KeadaanBod,
} from "./lokal";
import s from "./wrapped.module.css";

/*
 * Penampil cerita WAM Wrapped (desain 27): 12 kartu, bilah segmen, tutup, geser atau ketuk kiri dan kanan,
 * tombol panah keyboard. Gerak masuk kartu memakai token durasi (0 saat prefers-reduced-motion).
 */

const angka = (n: number) => n.toLocaleString("id-ID");
const jam = (detik: number) => `${Math.floor(detik / 60)}:${String(Math.floor(detik % 60)).padStart(2, "0")}`;

/** Bilah cerita 76: segmen 24 x 3 dan tombol tutup 44. */
export function BilahCerita({ indeks, total, gelap }: { indeks: number; total: number; gelap: boolean }) {
  return (
    <div className={s.bilah} data-tema={gelap ? "gelap" : "terang"}>
      <div className={s.segmen} aria-hidden>
        {Array.from({ length: total }, (_, i) => <span key={i} data-isi={i <= indeks} />)}
      </div>
      <Link href={app(RUTE.beranda)} className={s.tutup} aria-label="Tutup cerita">
        <Ikon nama="x" />
      </Link>
    </div>
  );
}

function Kaki() {
  return <p className={s.kaki}>{KAKI_WRAPPED}</p>;
}

function Kepala({ kartu, besar }: { kartu: KartuWrapped; besar?: boolean }) {
  return (
    <div className={s.kepala}>
      <p className={s.kicker}>{kartu.label}</p>
      <h2 className={besar ? s.judulBesar : s.judul}>{kartu.judul}</h2>
    </div>
  );
}

function BarisData({ label, judul, info, kanan }: { label: string; judul: string; info?: string; kanan?: ReactNode }) {
  return (
    <div className={s.barisData}>
      <div className={s.barisDataTeks}>
        <p className={s.labelKecil}>{label}</p>
        <p className={s.judulBaris}>{judul}</p>
        {info ? <p className={s.info}>{info}</p> : null}
      </div>
      {kanan}
    </div>
  );
}

/* ---------- Kartu per jenis ---------- */

function KartuPembuka({ kartu }: { kartu: KartuWrapped }) {
  const [wam, wrapped] = kartu.judul.split("\n");
  return (
    <>
      <img className={s.latarGambar} src={ASET_WRAPPED.kvPembuka} alt="" width={390} height={844} fetchPriority="high" />
      <span className={`${s.scrim} ${s.scrimKv}`} aria-hidden />
      <div className={s.lapis}>
        <div className={s.kepala}>
          <p className={s.kicker}>{kartu.label}</p>
          <h2 className={s.pembukaJudul}><span className={s.wam}>{wam}</span><span className={s.wrappedKata}>{wrapped}</span></h2>
          <p className={s.pembukaNama}>{kartu.teks[0]}</p>
          <p className={s.kalimat18}>{kartu.teks[1]}</p>
        </div>
        <img className={s.lockup} src={ASET_WRAPPED.lockup} alt="Werkudara Annual Meeting 2026, Shaping Tomorrow" width={390} height={191} />
        <p className={s.petunjuk}>{kartu.aksi?.[0]}</p>
      </div>
    </>
  );
}

function KartuFoto({ kartu, tanpaFoto, lanjut }: { kartu: KartuWrapped; tanpaFoto: boolean; lanjut: () => void }) {
  if (tanpaFoto) {
    const t = WRAPPED_PENGANTAR.tanpaFoto;
    return (
      <div className={s.lapis}>
        <div className={s.kepala}>
          <p className={s.kicker}>{kartu.label}</p>
          <h2 className={s.judul}>{t.judul}</h2>
        </div>
        <div className={s.kosongFoto}>
          <Ikon nama="camera-slash" />
          <p className={s.body16}>{t.teks}</p>
        </div>
        <div className={s.dorong} />
        <Tombol varian="secondary" penuh onClick={lanjut}>{t.aksi}</Tombol>
        <Kaki />
      </div>
    );
  }
  return (
    <div className={s.lapis}>
      <div className={s.kepala}>
        <p className={s.kicker}>{kartu.label}</p>
        <h2 className={s.judulSedang}>{kartu.judul}</h2>
        <p className={s.angkaFoto}>{kartu.angka}</p>
        <p className={s.satuanFoto}>{kartu.satuan}</p>
        <p className={s.info16}>{kartu.teks[0]}</p>
      </div>
      <div className={s.dorong} />
      <div className={s.fotoBaris}>
        {kartu.foto?.map((f) => <img key={f} src={f} alt="" width={106} height={150} loading="lazy" />)}
      </div>
      <Kaki />
    </div>
  );
}

function KartuKehadiran({ kartu }: { kartu: KartuWrapped }) {
  return (
    <div className={s.lapis}>
      <Kepala kartu={kartu} />
      <div className={s.kotakHadir} role="img" aria-label={kartu.judul}>
        {KOTAK_HADIR_RANI.map((hadir, i) => <span key={i} data-hadir={hadir} />)}
      </div>
      <p className={s.info}>{kartu.teks[0]}</p>
      <div className={s.daftar}>
        {kartu.baris?.map((b) => <BarisData key={b.label} label={b.label} judul={b.isi} info={b.keterangan} />)}
      </div>
      <div className={s.dorong} />
      <Kaki />
    </div>
  );
}

function KartuHariRamai({ kartu }: { kartu: KartuWrapped }) {
  const puncak = Math.max(...BATANG_HARI_RAMAI.map((b) => b.nilai));
  return (
    <div className={s.lapis}>
      <div className={s.kepala}>
        <p className={s.kicker}>{kartu.label}</p>
        <h2 className={s.hariBesar}>{kartu.judul}</h2>
        <p className={s.tanggal18}>{kartu.satuan}</p>
        <p className={s.kalimat18}>{kartu.teks[0]}</p>
      </div>
      <div className={s.dorong} />
      <ul className={s.grafik} aria-label="Foto per hari">
        {BATANG_HARI_RAMAI.map((b) => (
          <li key={b.hari} data-puncak={b.nilai === puncak}>
            <span className={s.nilaiBatang}>{b.nilai}</span>
            <span className={s.batang} style={{ height: b.nilai * 8 }} aria-hidden />
            <span className={s.hariBatang}>{b.hari}</span>
          </li>
        ))}
      </ul>
      <div className={s.dorong} />
      <Kaki />
    </div>
  );
}

function KartuMomen({ kartu }: { kartu: KartuWrapped }) {
  const teman = kartu.baris?.[1];
  const orang = teman?.orang ? cariOrang(teman.orang) : null;
  return (
    <div className={s.lapis}>
      <Kepala kartu={kartu} />
      <div className={s.fotoTerbaik}>
        <img src={kartu.foto?.[0]} alt="Foto Rani yang paling banyak mendapat reaksi" width={334} height={232} loading="lazy" />
        <span className={s.chipFoto}><Chip>{kartu.teks[0]}</Chip></span>
      </div>
      <div className={s.daftar}>
        {kartu.baris?.[0] ? <BarisData label={kartu.baris[0].label} judul={kartu.baris[0].isi} info={kartu.baris[0].keterangan} /> : null}
        {teman ? (
          <BarisData label={teman.label} judul={teman.isi} info={teman.keterangan}
            kanan={orang ? <Avatar inisial={orang.inisial} nama={orang.panggilan} /> : null} />
        ) : null}
      </div>
      <div className={s.dorong} />
      <Kaki />
    </div>
  );
}

function KartuMisi({ kartu }: { kartu: KartuWrapped }) {
  const berkesan = kartu.baris?.[0];
  return (
    <>
      <img className={s.latarGambar} src={ASET_WRAPPED.potretMisi} alt="" width={390} height={844} />
      <span className={`${s.scrim} ${s.scrimMisi}`} aria-hidden />
      <div className={`${s.lapis} ${s.lapisMisi}`}>
        <p className={s.kakiAtas}>{KAKI_WRAPPED}</p>
        <div className={s.kepala}>
          <p className={s.kicker}>{kartu.label}</p>
          <h2 className={s.judulMisi}>{kartu.judul}</h2>
        </div>
        <p className={s.angkaMisi}>{kartu.angka}</p>
        <p className={s.satuanMisi}>{kartu.satuan}</p>
        <p className={s.teks18}>{kartu.teks[0]}</p>
        <p className={`${s.teks18} ${s.jarak20}`}>{kartu.teks[1]}</p>
        {berkesan ? (
          <div className={s.berkesan}>
            <p className={s.kickerKecil}>{berkesan.label}</p>
            <p className={s.teks18}>{berkesan.isi}</p>
          </div>
        ) : null}
      </div>
    </>
  );
}

function KartuKarbon({ kartu }: { kartu: KartuWrapped }) {
  const [kamu, rata] = kartu.baris ?? [];
  return (
    <div className={s.lapisPenuh}>
      <div className={s.karbonAtas}>
        <img className={s.latarGambar} src={ASET_WRAPPED.kvKarbon} alt="" width={390} height={372} />
        <span className={`${s.scrim} ${s.scrimKarbon}`} aria-hidden />
        <div className={s.karbonTeks}>
          <p className={s.kicker}>{kartu.label}</p>
          <h2 className={s.judulSedang}>{kartu.judul}</h2>
          <p className={s.angkaKarbon}>{kartu.angka}</p>
          <p className={s.satuanKarbon}>{kartu.satuan}</p>
        </div>
      </div>
      <div className={s.karbonBawah}>
        <h3 className={s.judulSedang}>{kartu.teks[0]}</h3>
        <div className={s.bandingan}>
          {kamu ? (
            <div>
              <div className={s.bandinganBaris}><span className={s.labelKecil}>{kamu.label}</span><span className={s.nilaiKg}>{kamu.isi}</span></div>
              <span className={s.jalurKarbon} data-isi="true" style={{ width: `${(129 / 130) * 100}%` }} aria-hidden />
            </div>
          ) : null}
          {rata ? (
            <div>
              <div className={s.bandinganBaris}><span className={s.labelKecil}>{rata.label}</span><span className={s.nilaiKg}>{rata.isi}</span></div>
              <span className={s.jalurKarbon} aria-hidden />
            </div>
          ) : null}
        </div>
        <p className={s.info}>{kartu.teks[1]}</p>
        <div className={s.dorong} />
        <Kaki />
      </div>
    </div>
  );
}

function KartuGame({ kartu }: { kartu: KartuWrapped }) {
  return (
    <div className={s.lapis}>
      <Kepala kartu={kartu} />
      <div className={s.daftar}>
        {kartu.baris?.map((b) => (
          <div key={b.label} className={s.kartuSkor}>
            <p className={s.labelKecil}>{b.label}</p>
            <p className={s.tokoh}>{b.keterangan}</p>
            <p className={s.skor}>{b.isi}</p>
          </div>
        ))}
      </div>
      <div className={s.dorong} />
      <Kaki />
    </div>
  );
}

function KartuKlasemen({ kartu, bukaRincian }: { kartu: KartuWrapped; bukaRincian: () => void }) {
  const mozaik = kartu.baris?.[0];
  return (
    <div className={s.lapis}>
      <Kepala kartu={kartu} />
      <div className={s.daftarRapat}>
        <div className={s.kartuSkor}>
          <p className={s.labelKecil}>{kartu.teks[0]}</p>
          <p className={s.tokoh}>{kartu.teks[1]}</p>
          <p className={s.skor}>{kartu.angka}</p>
          <p className={s.info}>{kartu.satuan}</p>
          <span className={s.garis} aria-hidden />
          <div className={s.wlm}>
            <div className={s.wlmTeks}>
              <p className={s.judulWlm}>{kartu.teks[2]}</p>
              <p className={s.info}>{kartu.teks[3]}</p>
            </div>
            <button type="button" className={s.tautanAksi} onClick={bukaRincian}>{kartu.aksi?.[0]}</button>
          </div>
        </div>
        {mozaik ? (
          <div className={s.kartuMozaik}>
            <p className={s.labelKecil}>{mozaik.label}</p>
            <p className={s.tokoh}>{mozaik.isi}</p>
            <div className={s.ubin} aria-hidden>
              {kartu.foto?.map((f) => <img key={f} src={f} alt="" width={44} height={44} loading="lazy" />)}
            </div>
            <p className={s.info}>{mozaik.keterangan}</p>
          </div>
        ) : null}
      </div>
      <div className={s.dorong} />
      <Kaki />
    </div>
  );
}

function KartuAward({ kartu }: { kartu: KartuWrapped }) {
  const nomor = kartu.baris?.[0];
  return (
    <div className={s.lapis}>
      <Kepala kartu={kartu} />
      <div className={s.kartuAward}>
        <p className={s.labelKecil}>{kartu.teks[0]}</p>
        <p className={s.jamAward}>{kartu.angka}</p>
        <p className={s.tokoh}>{kartu.satuan}</p>
        <span className={s.garisFoil} aria-hidden />
        <p className={s.labelKecil}>{nomor?.label}</p>
        <p className={s.nomorAward}>{nomor?.isi}</p>
      </div>
      <div className={s.chipAward}><Chip>{kartu.teks[1]}</Chip></div>
      <div className={s.dorong} />
      <Kaki />
    </div>
  );
}

function UcapanTertulis() {
  const u = SALAM_BOD_KEADAAN.belumTersedia;
  return (
    <div className={s.ucapan}>
      <p className={s.labelKecil}>{u.label}</p>
      <p className={s.ucapanTeks}>{u.ucapan}</p>
      <p className={s.ucapanDari}>{u.dari}</p>
    </div>
  );
}

function KartuSalamBod({ kartu, bod, bacaUcapan }: { kartu: KartuWrapped; bod: KeadaanBod; bacaUcapan: () => void }) {
  const [main, setMain] = useState(false);
  const [detik, setDetik] = useState(0);
  useEffect(() => {
    if (!main) return;
    const t = window.setInterval(() => {
      setDetik((d) => {
        if (d + 1 >= DURASI_VIDEO) { setMain(false); return DURASI_VIDEO; }
        return d + 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [main]);

  if (bod === "belum") {
    const b = SALAM_BOD_KEADAAN.belumTersedia;
    return (
      <div className={s.lapis}>
        <Kepala kartu={kartu} />
        <div className={s.bannerLebar}><Banner jenis="info">{b.pesan}</Banner></div>
        <UcapanTertulis />
        <p className={s.info}>{b.teks}</p>
        <div className={s.dorong} />
        <Kaki />
      </div>
    );
  }
  const [awal, akhir] = [kartu.baris?.[0]?.label ?? "0:00", kartu.baris?.[0]?.isi ?? "0:48"];
  const keterangan = bod === "offline" ? SALAM_BOD_KEADAAN.offline.teks : bod === "memuat" ? SALAM_BOD_KEADAAN.memuat.teks : kartu.teks[0];
  return (
    <>
      <img className={s.latarGambar} src={ASET_WRAPPED.salamBod} alt="" width={390} height={844} />
      <span className={`${s.scrim} ${s.scrimBodAtas}`} aria-hidden />
      <span className={`${s.scrim} ${s.scrimBodBawah}`} aria-hidden />
      <div className={s.lapis}>
        <Kepala kartu={kartu} />
        {bod === "offline" ? <div className={s.bannerLebar}><Banner jenis="offline">{SALAM_BOD_KEADAAN.offline.pesan}</Banner></div> : null}
        <div className={s.dorong} />
        <div className={s.putarWadah}>
          {bod === "memuat" ? (
            <>
              <span className={s.putar} role="status" aria-label={SALAM_BOD_KEADAAN.memuat.pesan}><Ikon nama="hourglass-medium" /></span>
              <span className={s.chipMemuat} aria-hidden>{SALAM_BOD_KEADAAN.memuat.pesan}</span>
            </>
          ) : (
            <button type="button" className={s.putar} disabled={bod === "offline"} aria-pressed={main}
              aria-label={main ? "Jeda video salam dari BOD" : "Putar video salam dari BOD"} onClick={() => setMain((m) => !m)}>
              <Ikon nama={main ? "pause" : "play"} />
            </button>
          )}
        </div>
        <div className={s.dorong} />
        <div className={s.jalurPutar}>
          <span>{main || detik > 0 ? jam(detik) : awal}</span>
          <span className={s.jalur} role="progressbar" aria-label="Posisi video" aria-valuemin={0} aria-valuemax={DURASI_VIDEO} aria-valuenow={detik}>
            <span style={{ width: `${(detik / DURASI_VIDEO) * 100}%` }} />
          </span>
          <span>{akhir}</span>
        </div>
        <p className={s.keteranganVideo}>{keterangan}</p>
        <div className={s.aksiBawah}>
          <Tombol varian="secondary" onClick={bacaUcapan}>{kartu.aksi?.[0]}</Tombol>
        </div>
      </div>
    </>
  );
}

function KartuPenutup({ kartu, bagikan, ulangi }: { kartu: KartuWrapped; bagikan: () => void; ulangi: () => void }) {
  const [aksiBagikan, aksiUlangi, aksiSelesai] = kartu.aksi ?? [];
  return (
    <>
      <img className={s.latarGambar} src={ASET_WRAPPED.penutup} alt="" width={390} height={844} />
      <div className={`${s.lapis} ${s.lapisMisi}`}>
        <div className={s.kepala}>
          <p className={s.kicker}>{kartu.label}</p>
          <h2 className={s.judulMisi}>{kartu.judul}</h2>
        </div>
        <p className={`${s.teks18} ${s.jarakPenutup}`}>{kartu.teks[0]}</p>
        <div className={s.dorong} />
        <div className={s.aksiPenutup}>
          <Tombol varian="secondary" onClick={bagikan}>{aksiBagikan}</Tombol>
          <button type="button" className={s.tautanPutih} onClick={ulangi}>{aksiUlangi}</button>
          <Link href={app(RUTE.beranda)} className={s.tautanPutih}>{aksiSelesai}</Link>
        </div>
      </div>
    </>
  );
}

/* ---------- Rincian poin WLM (101812) ---------- */

function TabelPoin({ baris, totalLabel, total }: { baris: readonly { label: string; poin: number }[]; totalLabel: string; total: number }) {
  return (
    <div className={s.tabel}>
      {baris.map((b) => (
        <div key={b.label} className={s.tabelBaris}><span>{LABEL_RINCIAN[b.label] ?? b.label}</span><span className={s.tabelNilai}>{angka(b.poin)}</span></div>
      ))}
      <div className={`${s.tabelBaris} ${s.tabelTotal}`}><span>{totalLabel}</span><span className={s.tabelJumlah}>{angka(total)}</span></div>
    </div>
  );
}

function IsiRincian() {
  const r = RINCIAN_WLM_RANI;
  return (
    <div className={s.rincian}>
      <p className={s.info}>{RINCIAN_TEKS.pribadi}</p>
      <TabelPoin baris={r.pribadi} totalLabel={RINCIAN_TEKS.totalPribadi} total={r.totalPribadi} />
      <p className={s.info}>{r.judulBonus}</p>
      <TabelPoin baris={r.bonus} totalLabel={RINCIAN_TEKS.totalBonus} total={r.totalBonus} />
      <div className={s.hitungan}>
        <p className={s.body16}>{r.hitungan}</p>
        <p className={s.hasilWlm}>{r.hasil}</p>
        <p className={s.info}>{r.catatanBulat}</p>
      </div>
      <p className={s.info}>{r.catatanKirim}</p>
    </div>
  );
}

/* ---------- Penampil ---------- */

const LATAR: Record<KartuWrapped["jenis"], string> = {
  pembuka: s.latarGelap, foto: s.latarBg, kehadiran: s.latarBg, "hari-ramai": s.latarPeach, momen: s.latarBg,
  misi: s.latarGelap, "jejak-karbon": s.latarBg, "game-kelompok": s.latarKrem, klasemen: s.latarKrem,
  "award-night": s.latarIvory, "salam-bod": s.latarBodGelap, penutup: s.latarBrand,
};

export function PenampilCerita({ kodeAwal, tanpaFoto = false, bagikanTerbuka = false }: { kodeAwal?: string; tanpaFoto?: boolean; bagikanTerbuka?: boolean }) {
  const router = useRouter();
  const awal = pilihKartu(kodeAwal);
  const [indeks, setIndeks] = useState(awal.indeks);
  const [rincian, setRincian] = useState(awal.rincian);
  const [ucapan, setUcapan] = useState(false);
  const [bagikan, setBagikan] = useState(bagikanTerbuka);
  const geser = useRef<{ x: number; y: number } | null>(null);
  const tergeser = useRef(false);
  const total = KARTU.length;
  const kartu = KARTU[indeks];
  const bod = kartu.jenis === "salam-bod" ? awal.bod : "siap";
  const sheetTerbuka = rincian || ucapan || bagikan;

  const maju = useCallback(() => setIndeks((i) => Math.min(total - 1, i + 1)), [total]);
  const mundur = useCallback(() => setIndeks((i) => Math.max(0, i - 1)), []);

  useEffect(() => {
    if (sheetTerbuka) return;
    const tekan = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") { e.preventDefault(); maju(); }
      if (e.key === "ArrowLeft") { e.preventDefault(); mundur(); }
    };
    window.addEventListener("keydown", tekan);
    return () => window.removeEventListener("keydown", tekan);
  }, [maju, mundur, sheetTerbuka]);

  const mulaiGeser = (e: PointerEvent) => { geser.current = { x: e.clientX, y: e.clientY }; tergeser.current = false; };
  const akhirGeser = (e: PointerEvent) => {
    const g = geser.current;
    geser.current = null;
    if (!g) return;
    const dx = e.clientX - g.x;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(e.clientY - g.y)) {
      tergeser.current = true;
      if (dx < 0) maju(); else mundur();
    }
  };
  const ketuk = (e: MouseEvent<HTMLDivElement>) => {
    if (tergeser.current) { tergeser.current = false; return; }
    if ((e.target as HTMLElement).closest("a, button, [role='dialog']")) return;
    const kotak = e.currentTarget.getBoundingClientRect();
    if (e.clientX - kotak.left < kotak.width / 3) mundur(); else maju();
  };

  let isi: ReactNode;
  switch (kartu.jenis) {
    case "pembuka": isi = <KartuPembuka kartu={kartu} />; break;
    case "foto": isi = <KartuFoto kartu={kartu} tanpaFoto={tanpaFoto} lanjut={maju} />; break;
    case "kehadiran": isi = <KartuKehadiran kartu={kartu} />; break;
    case "hari-ramai": isi = <KartuHariRamai kartu={kartu} />; break;
    case "momen": isi = <KartuMomen kartu={kartu} />; break;
    case "misi": isi = <KartuMisi kartu={kartu} />; break;
    case "jejak-karbon": isi = <KartuKarbon kartu={kartu} />; break;
    case "game-kelompok": isi = <KartuGame kartu={kartu} />; break;
    case "klasemen": isi = <KartuKlasemen kartu={kartu} bukaRincian={() => setRincian(true)} />; break;
    case "award-night": isi = <KartuAward kartu={kartu} />; break;
    case "salam-bod": isi = <KartuSalamBod kartu={kartu} bod={bod} bacaUcapan={() => setUcapan(true)} />; break;
    case "penutup": isi = <KartuPenutup kartu={kartu} bagikan={() => setBagikan(true)} ulangi={() => setIndeks(0)} />; break;
  }

  const latar = kartu.jenis === "salam-bod" && bod === "belum" ? s.latarBg : LATAR[kartu.jenis];
  const bagikanKe = async () => {
    const data = { title: `WAM Wrapped ${KARTU_BAGIKAN.nama}`, text: KARTU_BAGIKAN.kaki };
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try { await navigator.share(data); return; } catch { /* dibatalkan: tetap di sheet */ return; }
    }
    router.push(app("momen/wrapped/kartu-bagikan"));
  };

  return (
    <section className={s.cerita} aria-roledescription="cerita" aria-label="WAM Wrapped">
      <p className={teks.srOnly} aria-live="polite">Kartu {indeks + 1} dari {total}</p>
      <div key={`${indeks}-${bod}`} className={`${s.kartu} ${latar}`} onClick={ketuk} onPointerDown={mulaiGeser} onPointerUp={akhirGeser}>
        {isi}
      </div>
      <BilahCerita indeks={indeks} total={total} gelap={bilahGelap(kartu, bod)} />
      <div className={s.navTersembunyi}>
        <button type="button" onClick={mundur} disabled={indeks === 0}>Kartu sebelumnya</button>
        <button type="button" onClick={maju} disabled={indeks === total - 1}>Kartu berikutnya</button>
      </div>

      <SheetLokal terbuka={rincian} onTutup={() => setRincian(false)} judul={RINCIAN_TEKS.judul} tutup>
        <IsiRincian />
      </SheetLokal>
      <SheetLokal terbuka={ucapan} onTutup={() => setUcapan(false)} judul={JUDUL_UCAPAN} tutup>
        <UcapanTertulis />
      </SheetLokal>
      <SheetLokal
        terbuka={bagikan}
        onTutup={() => setBagikan(false)}
        judul={KARTU_BAGIKAN.sheet.judul}
        atas={<KartuBagikan kecil />}
        aksi={
          <>
            <Tombol penuh onClick={bagikanKe}>{KARTU_BAGIKAN.sheet.aksi[0]}</Tombol>
            <Tombol varian="quiet" penuh onClick={() => router.push(app("momen/wrapped/kartu-bagikan"))}>{KARTU_BAGIKAN.sheet.aksi[1]}</Tombol>
          </>
        }
      >
        <p className={s.sheetTeks}>{KARTU_BAGIKAN.sheet.teks}</p>
      </SheetLokal>
    </section>
  );
}

/** Rute `momen/wrapped/cerita/:kartu` (11642 sampai 12110, 101812, 12071, 12033, 12003). */
export function CeritaWrapped({ param }: PropsLayar) {
  return <PenampilCerita key={param.kartu} kodeAwal={param.kartu} />;
}

/** Rute `momen/wrapped/sedikit` (12352): kartu Foto tanpa foto darimu. */
export function CeritaSedikit() {
  return <PenampilCerita kodeAwal="02" tanpaFoto />;
}

/** Rute `momen/wrapped/bagikan` (12153): kartu Penutup dengan sheet Bagikan kartuku terbuka. */
export function CeritaBagikan() {
  return <PenampilCerita kodeAwal="11" bagikanTerbuka />;
}
