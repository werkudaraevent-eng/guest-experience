"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { HARI, cariSesi } from "../../../data/agenda";
import { nomorHari } from "../../../data/keadaan";
import { useDemo } from "../../../shell/Demo";
import { Banner, Ikon, IkonTombol, Skeleton, Switch, Tombol, useToast } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { Bilah, ChipLokal, KartuKosong, SheetPanitia } from "./Bagian";
import { CONTOH_UBAH, HARI_RUNDOWN, PENERIMA_KABAR, PENGUBAH, RIWAYAT_AWAL, type EntriRiwayat } from "./data-lokal";
import { barisHari, hitungUbahJam, ubahanAwal, type Baris, type Ubahan } from "./rundown-model";
import { KabariPeserta, Pratinjau, SheetUbahJam, type AwalUbah, type HasilUbah } from "./UbahJam";
import s from "./panitia-inti.module.css";

/*
 * Rundown live (halaman 29): frame 48081 Hari 2 dan semua keadaannya. Sesi dari data/agenda.ts, status dari
 * data/keadaan.ts, ubahan panitia (jam, tempat, batal, absen) disimpan di state layar ini saja.
 * Alur: Ubah jam di baris -> sheet jam (bergeser, bentrok) -> konfirmasi besok bila perlu -> alasan dan
 * pratinjau bila Kabari peserta menyala -> tersimpan dengan toast. Menu titik tiga -> Pindah tempat, Batalkan sesi, Absen.
 */

export type KeadaanRundown =
  | "biasa" | "menu" | "pindah" | "ubah" | "alasan" | "bentrok" | "orang-lain"
  | "tersimpan" | "riwayat" | "batalkan" | "besok" | "offline" | "kosong" | "memuat";

type SheetAktif =
  | { jenis: "menu"; id: string }
  | { jenis: "pindah"; id: string; tempat?: string }
  | { jenis: "ubah"; id: string; awal?: Omit<AwalUbah, "mulai" | "selesai"> & Partial<Pick<AwalUbah, "mulai" | "selesai">> }
  | { jenis: "batal"; id: string }
  | { jenis: "riwayat" }
  | null;

const DIUBAH = `${PENGUBAH.nama} · ${PENGUBAH.jam}`;
const metaRiwayat = (kabari: boolean) => (kabari ? `${DIUBAH} · dikabari ${PENERIMA_KABAR} orang` : DIUBAH);
const pesanSimpan = (kabari: boolean) => (kabari ? `Kabar terkirim ke ${PENERIMA_KABAR} orang` : "Jadwal tersimpan");

type Data = { ubahan: Record<string, Ubahan>; riwayat: EntriRiwayat[] };

/** Terapkan hasil Ubah jam ke ubahan dan riwayat (dipakai alur dan keadaan awal Tersimpan). */
function terapkanUbahJam(d: Data, target: Baris, h: HasilUbah): Data {
  const ubahan = { ...d.ubahan, [target.id]: { ...d.ubahan[target.id], mulai: h.mulai, selesai: h.selesai, diubah: DIUBAH } };
  const baru: EntriRiwayat[] = h.geser.map((g) => ({ id: `r-${g.id}-${Date.now()}`, judul: g.judul, isi: `Jam ${g.mulai}-${g.selesai}, tadinya ${g.lama}`, meta: metaRiwayat(h.kabari) }));
  for (const g of h.geser) ubahan[g.id] = { ...ubahan[g.id], mulai: g.mulai, selesai: g.selesai, diubah: DIUBAH };
  baru.push({ id: `r-${target.id}-${Date.now()}`, judul: target.judul, isi: `Jam ${h.mulai}-${h.selesai}, tadinya ${target.mulai}-${target.selesai}`, meta: metaRiwayat(h.kabari) });
  return { ubahan, riwayat: [...baru, ...d.riwayat] };
}

/** Data awal per keadaan. Tersimpan dan Riwayat memakai hasil ubah jam frame 48317 (08.30 sampai 12.30). */
function dataAwal(awal: KeadaanRundown, keadaan: Parameters<typeof barisHari>[2]): Data {
  const d: Data = { ubahan: ubahanAwal(), riwayat: [...RIWAYAT_AWAL] };
  if (awal !== "tersimpan" && awal !== "riwayat") return d;
  const daftar = barisHari(2, d.ubahan, keadaan);
  const target = daftar.find((b) => b.id === CONTOH_UBAH.sesi)!;
  const lanjut = daftar.filter((b) => !b.batal && b.mulai >= target.selesai);
  const { mulai, selesai } = CONTOH_UBAH.geser;
  const hit = hitungUbahJam(target, lanjut, mulai, selesai, {});
  const geser = hit.daftar.filter((x) => x.centang && x.baru).map((x) => ({ id: x.baris.id, judul: x.baris.judul, lama: `${x.baris.mulai}-${x.baris.selesai}`, mulai: x.baru!.mulai, selesai: x.baru!.selesai }));
  return terapkanUbahJam(d, target, { mulai, selesai, geser, kabari: true, alasan: CONTOH_UBAH.alasan });
}

function sheetAwal(awal: KeadaanRundown): SheetAktif {
  const id = CONTOH_UBAH.sesi;
  switch (awal) {
    case "menu": return { jenis: "menu", id };
    case "pindah": return { jenis: "pindah", id, tempat: CONTOH_UBAH.tempatBaru };
    case "ubah": return { jenis: "ubah", id, awal: { ...CONTOH_UBAH.geser } };
    case "alasan": return { jenis: "ubah", id, awal: { ...CONTOH_UBAH.geser, langkah: "alasan", alasan: CONTOH_UBAH.alasan } };
    case "bentrok": return { jenis: "ubah", id, awal: { mulai: CONTOH_UBAH.bentrok.mulai, selesai: CONTOH_UBAH.bentrok.selesai, centang: { [CONTOH_UBAH.bentrok.lepas]: false } } };
    case "orang-lain": return { jenis: "ubah", id, awal: { ...CONTOH_UBAH.geser, banner: true } };
    case "besok": return { jenis: "ubah", id, awal: { ...CONTOH_UBAH.besok, langkah: "besok" } };
    case "riwayat": return { jenis: "riwayat" };
    case "batalkan": return { jenis: "batal", id };
    default: return null;
  }
}

function BarisSesi({ b, onUbahJam, onMenu }: { b: Baris; onUbahJam: () => void; onMenu: () => void }) {
  const berlangsung = b.status === "berlangsung";
  return (
    <li className={s.sesi} data-berlangsung={berlangsung || undefined}>
      <div className={s.sesiTeks}>
        <p className={s.teksInfo}>{b.mulai} sampai {b.selesai}</p>
        <p className={s.teksJudul} data-coret={b.batal || undefined}>{b.judul}</p>
        <div className={s.meta}>
          <span className={s.teksInfo}>{b.tempat}</span>
          {b.batal ? <ChipLokal nada="bahaya" ikon="warning">Dibatalkan</ChipLokal> : b.status === "selesai" ? <ChipLokal nada="netral">Selesai</ChipLokal> : berlangsung ? <ChipLokal nada="primary">Sedang berlangsung</ChipLokal> : null}
          {b.diubah ? (
            <span className={`${s.teksInfo} ${s.diubah}`}><Ikon nama="clock-counter-clockwise" ukuran={16} />diubah {b.diubah}</span>
          ) : null}
        </div>
      </div>
      {b.status !== "selesai" ? (
        <div className={s.aksiSesi}>
          {!b.batal ? (
            <button type="button" className={s.ubahJam} onClick={onUbahJam} aria-label={`Ubah jam ${b.judul}`}>Ubah jam</button>
          ) : null}
          <IkonTombol ikon="dots-three-vertical" label={`Pilihan sesi ${b.judul}`} onClick={onMenu} />
        </div>
      ) : null}
    </li>
  );
}

function SheetPindah({ target, awal, onTutup, onSimpan }: { target: Baris; awal?: string; onTutup: () => void; onSimpan: (tempat: string, kabari: boolean) => void }) {
  const [tempat, setTempat] = useState(awal ?? target.tempat);
  const [kabari, setKabari] = useState(true);
  const id = useId();
  const baru = tempat.trim();
  const berubah = baru.length > 0 && baru !== target.tempat;
  return (
    <SheetPanitia
      terbuka
      onTutup={onTutup}
      judul="Pindah tempat"
      subjudul={`${target.judul}  ·  ${target.mulai} sampai ${target.selesai}`}
      aksi={
        <>
          <Tombol penuh disabled={!berubah} onClick={() => onSimpan(baru, kabari)}>Simpan</Tombol>
          <Tombol penuh varian="quiet" onClick={onTutup}>Batal</Tombol>
        </>
      }
    >
      <div className={s.isian}>
        <label htmlFor={id} className={s.labelIsian}>Tempat</label>
        <div className={s.kotakIsian} data-tinggi="area">
          <input id={id} className={s.inputTeks} value={tempat} maxLength={60} autoComplete="off" onChange={(e) => setTempat(e.target.value)} />
          <span className={s.hitung} aria-live="polite">{tempat.length}/60</span>
        </div>
      </div>
      <p className={s.teksInfo}>Tadinya {target.tempat}</p>
      <KabariPeserta nyala={kabari} onUbah={setKabari} />
      {kabari && berubah ? <Pratinjau judul={`${target.judul} pindah tempat`} isi={`Kini di ${baru}, tadinya ${target.tempat}.`} /> : null}
    </SheetPanitia>
  );
}

function RundownMemuat() {
  return (
    <div className={s.kartu} role="status" aria-label="Memuat rundown">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className={s.barisMemuat}>
          <Skeleton lebar={80} tinggi={12} batang lembut />
          <Skeleton lebar={180} tinggi={16} batang lembut />
          <Skeleton lebar={120} tinggi={12} batang lembut />
        </div>
      ))}
    </div>
  );
}

export function Rundown({ awal = "biasa" }: { awal?: KeadaanRundown }) {
  const { keadaan } = useDemo();
  const toast = useToast();
  const [hari, setHari] = useState(() => Math.min(4, Math.max(1, nomorHari(keadaan))));
  const [data, setData] = useState<Data>(() => dataAwal(awal, keadaan));
  const [sheet, setSheet] = useState<SheetAktif>(() => sheetAwal(awal));
  const toastAwal = useRef(false);

  useEffect(() => {
    if (awal === "tersimpan" && !toastAwal.current) {
      toastAwal.current = true;
      toast(pesanSimpan(true));
    }
  }, [awal, toast]);

  const daftar = useMemo(() => (awal === "kosong" ? [] : barisHari(hari, data.ubahan, keadaan)), [awal, hari, data.ubahan, keadaan]);
  const hariSesi = (id: string) => cariSesi(id)?.hari ?? hari;
  const cari = (id: string) => barisHari(hariSesi(id), data.ubahan, keadaan).find((b) => b.id === id);
  const tutup = useCallback(() => setSheet(null), []);
  const target = sheet && "id" in sheet ? cari(sheet.id) : undefined;

  const ubahSesi = (id: string, u: Ubahan) => setData((d) => ({ ...d, ubahan: { ...d.ubahan, [id]: { ...d.ubahan[id], ...u } } }));

  const simpanJam = (t: Baris, h: HasilUbah) => {
    setData((d) => terapkanUbahJam(d, t, h));
    setSheet(null);
    toast(pesanSimpan(h.kabari));
  };
  const simpanTempat = (t: Baris, tempat: string, kabari: boolean) => {
    setData((d) => ({
      ubahan: { ...d.ubahan, [t.id]: { ...d.ubahan[t.id], tempat, diubah: DIUBAH } },
      riwayat: [{ id: `r-${t.id}-${Date.now()}`, judul: t.judul, isi: `Tempat ${tempat}, tadinya ${t.tempat}`, meta: metaRiwayat(kabari) }, ...d.riwayat],
    }));
    setSheet(null);
    toast(pesanSimpan(kabari));
  };
  const batalkan = (t: Baris) => {
    setData((d) => ({
      ubahan: { ...d.ubahan, [t.id]: { ...d.ubahan[t.id], batal: true, diubah: DIUBAH } },
      riwayat: [{ id: `r-${t.id}-${Date.now()}`, judul: t.judul, isi: "Dibatalkan", meta: metaRiwayat(true), coret: true }, ...d.riwayat],
    }));
    setSheet(null);
    toast(pesanSimpan(true));
  };

  const lanjutDari = (t: Baris) => {
    const semua = barisHari(hariSesi(t.id), data.ubahan, keadaan);
    return semua.filter((b) => b.id !== t.id && !b.batal && b.mulai >= t.selesai);
  };
  const besokLabel = HARI.find((h) => h.nomor === hari + 1)?.tanggal ?? HARI.find((h) => h.nomor === hari)?.tanggal ?? "";

  return (
    <div className={s.layar}>
      <Bilah
        judul="Rundown live"
        kembaliKe={app(RP.hub)}
        aksi={<IkonTombol ikon="clock-counter-clockwise" label="Riwayat perubahan" onClick={() => setSheet({ jenis: "riwayat" })} />}
      />
      <div className={s.pilihHari} role="group" aria-label="Pilih hari">
        {HARI_RUNDOWN.map((h) => (
          <button key={h.nomor} type="button" className={s.hari} aria-pressed={h.nomor === hari} onClick={() => setHari(h.nomor)}>
            <span className={s.hariNama}>{h.hari}</span>
            <span className={s.teksJudul}>{h.tanggal}</span>
          </button>
        ))}
      </div>

      {awal === "offline" ? <Banner jenis="offline">Tidak ada koneksi. Jadwal yang tampil mungkin belum yang terbaru.</Banner> : null}

      {awal === "memuat" ? (
        <RundownMemuat />
      ) : daftar.length === 0 ? (
        <KartuKosong ikon="calendar-blank" judul="Belum ada sesi di hari ini" isi="Rundown diisi lewat WAM" />
      ) : (
        <ul className={`${s.kartu} ${s.daftarSesi}`} aria-label="Sesi">
          {daftar.map((b) => (
            <BarisSesi key={b.id} b={b} onUbahJam={() => setSheet({ jenis: "ubah", id: b.id })} onMenu={() => setSheet({ jenis: "menu", id: b.id })} />
          ))}
        </ul>
      )}

      {sheet?.jenis === "menu" && target ? (
        <SheetPanitia terbuka onTutup={tutup} judul={target.judul} subjudul={`${target.mulai} sampai ${target.selesai}`}>
          <div className={s.kartuDaftar}>
            <button type="button" className={s.barisMenu} onClick={() => setSheet({ jenis: "pindah", id: target.id })}>
              <Ikon nama="map-pin" />
              <span className={s.teksJudul}>Pindah tempat</span>
            </button>
            {!target.batal ? (
              <button type="button" className={s.barisMenu} onClick={() => setSheet({ jenis: "batal", id: target.id })}>
                <Ikon nama="x" />
                <span className={s.teksJudul}>Batalkan sesi</span>
              </button>
            ) : null}
            <div className={s.barisMenu} data-saklar>
              <span className={s.barisTeks}>
                <span className={s.teksJudul}>Absen untuk sesi ini</span>
                <span className={s.teksInfo}>Sesi wajib. Peserta absen di tablet wajah pintu ruang.</span>
              </span>
              <Switch nyala={target.absen} onUbah={(n) => ubahSesi(target.id, { absen: n })} label="Absen untuk sesi ini" />
            </div>
          </div>
        </SheetPanitia>
      ) : null}

      {sheet?.jenis === "pindah" && target ? (
        <SheetPindah target={target} awal={sheet.tempat} onTutup={tutup} onSimpan={(t, k) => simpanTempat(target, t, k)} />
      ) : null}

      {sheet?.jenis === "ubah" && target ? (
        <SheetUbahJam
          target={target}
          lanjut={lanjutDari(target)}
          besokLabel={besokLabel}
          awal={{ mulai: target.mulai, selesai: target.selesai, ...sheet.awal }}
          onTutup={tutup}
          onSimpan={(h) => simpanJam(target, h)}
        />
      ) : null}

      {sheet?.jenis === "batal" && target ? (
        <SheetPanitia
          terbuka
          onTutup={tutup}
          judul="Batalkan sesi ini?"
          tutup={false}
          aksi={
            <>
              <Tombol penuh varian="danger" onClick={() => batalkan(target)}>Batalkan sesi</Tombol>
              <Tombol penuh varian="quiet" onClick={tutup}>Kembali</Tombol>
            </>
          }
        >
          <p className={s.teksSheet}>Sesi tampil dicoret di Agenda. Peserta diberi kabar.</p>
        </SheetPanitia>
      ) : null}

      {sheet?.jenis === "riwayat" ? (
        <SheetPanitia terbuka onTutup={tutup} judul="Riwayat perubahan">
          <ul className={s.kartuDaftar} aria-label="Riwayat perubahan">
            {data.riwayat.map((r) => (
              <li key={r.id} className={s.entriRiwayat}>
                <span className={s.teksJudul} data-coret={r.coret || undefined}>{r.judul}</span>
                <span className={s.teksIsi}>{r.isi}</span>
                <span className={s.teksInfo}>{r.meta}</span>
              </li>
            ))}
          </ul>
        </SheetPanitia>
      ) : null}
    </div>
  );
}

export const RundownHari2 = () => <Rundown />;
export const RundownMenuSesi = () => <Rundown awal="menu" />;
export const RundownPindahTempat = () => <Rundown awal="pindah" />;
export const RundownUbahJam = () => <Rundown awal="ubah" />;
export const RundownAlasan = () => <Rundown awal="alasan" />;
export const RundownBentrok = () => <Rundown awal="bentrok" />;
export const RundownDiubahOrangLain = () => <Rundown awal="orang-lain" />;
export const RundownTersimpan = () => <Rundown awal="tersimpan" />;
export const RundownRiwayat = () => <Rundown awal="riwayat" />;
export const RundownBatalkan = () => <Rundown awal="batalkan" />;
export const RundownSelesaiBesok = () => <Rundown awal="besok" />;
export const RundownOffline = () => <Rundown awal="offline" />;
export const RundownKosong = () => <Rundown awal="kosong" />;
export const RundownMemuatLayar = () => <Rundown awal="memuat" />;
