"use client";

import { useId, useMemo, useState } from "react";
import { Banner, Ikon, Switch, Tombol } from "../../../ui";
import { PENERIMA_KABAR, PENGUBAH } from "./data-lokal";
import { SheetPanitia } from "./Bagian";
import { hitungUbahJam, teksGeser, type Baris } from "./rundown-model";
import s from "./panitia-inti.module.css";

/*
 * Sheet Ubah jam (frame 48317 bergeser, 48465 bentrok, 48609 diubah orang lain, 54833 alasan dan pratinjau,
 * 54728 selesai keesokan harinya). Langkah: jam, lalu (bila jam selesai sebelum jam mulai) konfirmasi besok,
 * lalu (bila Kabari peserta menyala) alasan dan pratinjau notifikasi, lalu tersimpan.
 */

export type LangkahUbah = "jam" | "besok" | "alasan";

export type AwalUbah = {
  mulai: string;
  selesai: string;
  centang?: Record<string, boolean>;
  /** Banner "Jadwal ini baru saja diubah Galih" (48609). */
  banner?: boolean;
  langkah?: LangkahUbah;
  alasan?: string;
};

export type HasilUbah = {
  mulai: string;
  selesai: string;
  geser: { id: string; judul: string; lama: string; mulai: string; selesai: string }[];
  kabari: boolean;
  alasan: string;
};

const huruf = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

/** Kartu Kabari peserta: lonceng, judul, jumlah penerima, saklar. */
export function KabariPeserta({ nyala, onUbah }: { nyala: boolean; onUbah: (n: boolean) => void }) {
  return (
    <div className={s.kartuBaris}>
      <Ikon nama="bell-ringing" />
      <span className={s.barisTeks}>
        <span className={s.teksJudul}>Kabari peserta</span>
        <span className={s.teksInfo}>Notifikasi ke {PENERIMA_KABAR} orang</span>
      </span>
      <Switch nyala={nyala} onUbah={onUbah} label="Kabari peserta" />
    </div>
  );
}

/** Pratinjau notifikasi: WAM 2026, sekarang, judul, isi. */
export function Pratinjau({ judul, isi }: { judul: string; isi: string }) {
  return (
    <section className={s.grupRapat} aria-label="Pratinjau notifikasi">
      <p className={s.kicker}>PRATINJAU NOTIFIKASI</p>
      <div className={s.pratinjau}>
        <div className={s.pratinjauAtas}>
          <Ikon nama="bell" className={s.ikonPrimary} />
          <span className={s.labelKecil}>WAM 2026</span>
          <span className={s.labelKecil}>sekarang</span>
        </div>
        <p className={s.teksJudul}>{judul}</p>
        <p className={s.teksInfo}>{isi}</p>
      </div>
    </section>
  );
}

function IsianJam({ label, nilai, onUbah }: { label: string; nilai: string; onUbah: (v: string) => void }) {
  const id = useId();
  return (
    <div className={s.isian}>
      <label htmlFor={id} className={s.labelIsian}>{label}</label>
      <div className={s.kotakIsian}>
        <Ikon nama="clock" className={s.ikonRedup} />
        <input id={id} className={s.inputJam} value={nilai} inputMode="numeric" maxLength={5} autoComplete="off" onChange={(e) => onUbah(e.target.value)} />
      </div>
    </div>
  );
}

/** Jam yang sudah dipilih di langkah alasan: diketuk untuk kembali ke langkah jam. */
function JamTerpilih({ label, nilai, onKetuk }: { label: string; nilai: string; onKetuk: () => void }) {
  return (
    <div className={s.isian}>
      <span className={s.labelIsian} aria-hidden>{label}</span>
      <button type="button" className={s.kotakIsian} onClick={onKetuk} aria-label={`${label} ${nilai}, ubah jam`}>
        <Ikon nama="clock" className={s.ikonRedup} />
        <span className={s.inputJam}>{nilai}</span>
      </button>
    </div>
  );
}

export function SheetUbahJam({ target, lanjut, besokLabel, awal, onTutup, onSimpan }: {
  target: Baris;
  lanjut: Baris[];
  /** Tanggal hari berikutnya, mis. "Kam, 7 Jan". */
  besokLabel: string;
  awal: AwalUbah;
  onTutup: () => void;
  onSimpan: (h: HasilUbah) => void;
}) {
  const [mulai, setMulai] = useState(awal.mulai);
  const [selesai, setSelesai] = useState(awal.selesai);
  const [centang, setCentang] = useState<Record<string, boolean>>(awal.centang ?? {});
  const [banner, setBanner] = useState(Boolean(awal.banner));
  const [langkah, setLangkah] = useState<LangkahUbah>(awal.langkah ?? "jam");
  const [kabari, setKabari] = useState(true);
  const [alasan, setAlasan] = useState(awal.alasan ?? "");
  const idAlasan = useId();

  const h = useMemo(() => hitungUbahJam(target, lanjut, mulai, selesai, centang), [target, lanjut, mulai, selesai, centang]);
  const lama = `${target.mulai} sampai ${target.selesai}`;

  const simpan = () =>
    onSimpan({
      mulai,
      selesai,
      geser: h.daftar.filter((d) => d.centang && d.baru).map((d) => ({ id: d.baris.id, judul: d.baris.judul, lama: `${d.baris.mulai}-${d.baris.selesai}`, mulai: d.baru!.mulai, selesai: d.baru!.selesai })),
      kabari,
      alasan: alasan.trim(),
    });
  const lanjutDariJam = () => {
    if (h.besok) setLangkah("besok");
    else if (kabari) setLangkah("alasan");
    else simpan();
  };
  const lanjutDariBesok = () => (kabari ? setLangkah("alasan") : simpan());
  const muatUlang = () => {
    setMulai(target.mulai);
    setSelesai(target.selesai);
    setCentang({});
    setBanner(false);
  };

  if (langkah === "besok") {
    return (
      <SheetPanitia
        terbuka
        onTutup={onTutup}
        judul="Selesai keesokan harinya?"
        tutup={false}
        aksi={
          <>
            <Tombol penuh onClick={lanjutDariBesok}>Ya, selesai besok</Tombol>
            <Tombol penuh varian="quiet" onClick={() => setLangkah("jam")}>Ubah jam</Tombol>
          </>
        }
      >
        <p className={s.teksSheet}>Jam selesai lebih awal dari jam mulai, jadi sesi berakhir besok: {besokLabel}  ·  {selesai}.</p>
      </SheetPanitia>
    );
  }

  if (langkah === "alasan") {
    const isiNotif = `Kini ${mulai} sampai ${selesai}, tadinya ${lama}.${alasan.trim() ? ` ${alasan.trim()}` : ""}`;
    return (
      <SheetPanitia
        terbuka
        onTutup={onTutup}
        judul={`Ubah jam  ·  ${target.judul}`}
        aksi={
          <>
            <Tombol penuh onClick={simpan}>Simpan</Tombol>
            <Tombol penuh varian="quiet" onClick={onTutup}>Batal</Tombol>
          </>
        }
      >
        <div className={s.duaKolom}>
          <JamTerpilih label="Mulai" nilai={mulai} onKetuk={() => setLangkah("jam")} />
          <JamTerpilih label="Selesai" nilai={selesai} onKetuk={() => setLangkah("jam")} />
        </div>
        <p className={s.teksInfo}>Tadinya {lama}{h.geser !== 0 ? `  ·  ${teksGeser(h.geser)}` : ""}</p>
        <div className={s.isian}>
          <label htmlFor={idAlasan} className={s.labelIsian}>Alasan (ikut di notifikasi)</label>
          <div className={s.kotakIsian} data-tinggi="area">
            <textarea id={idAlasan} className={s.areaTeks} value={alasan} maxLength={100} rows={2} onChange={(e) => setAlasan(e.target.value)} />
            <span className={s.hitung} aria-live="polite">{alasan.length}/100</span>
          </div>
        </div>
        <KabariPeserta nyala={kabari} onUbah={setKabari} />
        {kabari ? <Pratinjau judul={`Jam ${huruf(target.judul)} berubah`} isi={isiNotif} /> : null}
      </SheetPanitia>
    );
  }

  return (
    <SheetPanitia
      terbuka
      onTutup={onTutup}
      judul={`Ubah jam · ${target.judul}`}
      aksi={
        <>
          <Tombol penuh onClick={lanjutDariJam} disabled={!h.sah || !h.berubah || h.adaBentrok}>Simpan</Tombol>
          <Tombol penuh varian="quiet" onClick={onTutup}>Batal</Tombol>
        </>
      }
    >
      {banner ? (
        <Banner jenis="galat">
          <div className={s.bannerIsi}>
            <span>Jadwal ini baru saja diubah {PENGUBAH.nama}. Muat ulang untuk melihat jam terbaru.</span>
            <button type="button" className={s.tautanTeks} onClick={muatUlang}>Muat ulang</button>
          </div>
        </Banner>
      ) : null}
      <div className={s.duaKolom}>
        <IsianJam label="Mulai" nilai={mulai} onUbah={setMulai} />
        <IsianJam label="Selesai" nilai={selesai} onUbah={setSelesai} />
      </div>
      {!h.sah ? (
        <p className={s.galat} role="alert"><Ikon nama="warning-circle" ukuran={16} />Tulis jam seperti 08.30</p>
      ) : h.berubah ? (
        <p className={s.teksInfo}>Tadinya {lama}{h.geser !== 0 ? ` · ${teksGeser(h.geser)}` : ""}</p>
      ) : null}
      {h.daftar.length > 0 ? (
        <div className={s.grupRapat}>
          <p className={s.labelIsian}>Sesi berikutnya ikut bergeser {teksGeser(h.geser)}</p>
          <div className={s.kartuDaftar}>
            {h.daftar.map((d) => (
              <label key={d.baris.id} className={s.barisCentang}>
                <input
                  type="checkbox"
                  className={s.centang}
                  checked={d.centang}
                  onChange={(e) => setCentang((c) => ({ ...c, [d.baris.id]: e.target.checked }))}
                />
                <span className={s.kotakCentang} aria-hidden><Ikon nama="check" ukuran={16} /></span>
                <span className={s.barisTeksRenggang}>
                  <span className={s.teksJudul}>{d.baris.judul}</span>
                  <span className={s.teksInfo}>
                    {d.baru ? `${d.baru.mulai} sampai ${d.baru.selesai} · tadinya ${d.baris.mulai} sampai ${d.baris.selesai}` : `${d.baris.mulai} sampai ${d.baris.selesai} · tetap`}
                  </span>
                  {d.bentrok ? <span className={s.galat}><Ikon nama="warning-circle" ukuran={16} />Bentrok. Centang atau ubah jamnya.</span> : null}
                </span>
              </label>
            ))}
          </div>
        </div>
      ) : null}
      <KabariPeserta nyala={kabari} onUbah={setKabari} />
    </SheetPanitia>
  );
}
