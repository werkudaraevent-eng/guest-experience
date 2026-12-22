"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { REKAP_ISIAN, ROMBONGAN } from "../../../data/karbon";
import { teks } from "../../../theme/Tema";
import { Avatar, Banner, Chip, Ikon, KeadaanKosong, TabSegmen, TopBar, useToast } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { BarisIkon, LencanaIntern, Ringkasan, SkeletonBaris, SkeletonRingkas, gabung } from "./Bersama";
import { BELUM_PANITIA, DAFTAR_INTERN, TEKS_KARBON, TERISI_PANITIA, cariBarisIsian, type BarisIsian } from "./data-lokal";
import { lihatBukaTerisi, lupakanBukaTerisi, simpanKarbon, useToko } from "./toko";
import s from "./karbon-intern.module.css";

/*
 * Isi jejak karbon, daftar peserta. Panitia: [81827] belum lengkap, [82100] tersimpan, [82402] offline,
 * [82505] memuat, [82567] semua terisi. Intern: [83349] dengan filter CARBON dan ASTRA.
 * Bukan petugas: [82621]. Simpan di formulir memindahkan orang ke Terisi (state lokal toko.ts).
 */

export type AwalDaftar = "normal" | "tersimpan" | "offline" | "memuat" | "semua";
type Tab = "belum" | "terisi" | "kelompok" | "semua";

const cariBaris = cariBarisIsian;
export const hrefIsi = (orang: string) => app(`${RP.karbon}/isi/${orang}`);

function BarisOrang({ baris, offline }: { baris: BarisIsian; offline?: boolean }) {
  const terisi = baris.kg !== undefined;
  const menunggu = offline && !terisi && baris.menungguKirim;
  const info = terisi ? `${angka(baris.kg!)} kg` : menunggu ? baris.menungguKirim : baris.belum;
  return (
    <Link href={hrefIsi(baris.orang)} className={s.baris}>
      <Avatar inisial={baris.nama.charAt(0)} nama={baris.nama} />
      <span className={s.barisTeks}>
        <span className={teks.title}>{baris.nama}</span>
        <span className={gabung(teks.bodyS, s.redup)}>{baris.kelompok} · {info}</span>
      </span>
      {terisi ? (
        <Chip nada="sukses" ikon="check-circle">Terisi</Chip>
      ) : menunggu ? (
        <Chip nada="peringatan" ikon="cloud-slash">Menunggu kirim</Chip>
      ) : (
        <span className={s.aksiIsi}>Isi</span>
      )}
    </Link>
  );
}

const angka = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });

export function DaftarKarbon({ awal = "normal", mode = "panitia" }: { awal?: AwalDaftar; mode?: "panitia" | "intern" }) {
  const { karbon } = useToko();
  const toast = useToast();
  const intern = mode === "intern";
  // Pilihan yang terbuka saat layar dibuka tampil di kiri, seperti desain [81827] dan [82100].
  const [tabAwal] = useState<Tab>(() => (intern ? "kelompok" : awal === "tersimpan" || lihatBukaTerisi() ? "terisi" : "belum"));
  const [tab, setTab] = useState<Tab>(tabAwal);
  const [cari, setCari] = useState("");
  const sudah = useRef(false);
  useEffect(() => lupakanBukaTerisi(), []);

  // [82100] keadaan sesudah Simpan untuk Rani: Rani pindah ke Terisi dan toast tampil.
  useEffect(() => {
    if (awal !== "tersimpan" || sudah.current) return;
    sudah.current = true;
    simpanKarbon("rani", 129);
    toast(REKAP_ISIAN.toastTersimpan);
  }, [awal, toast]);

  const data = useMemo(() => {
    const tersimpan = Object.keys(karbon).reverse().flatMap((o) => {
      const b = cariBaris(o);
      return b ? [{ ...b, kg: karbon[o], belum: undefined }] : [];
    });
    const belum = BELUM_PANITIA.filter((b) => !(b.orang in karbon));
    const terisi = [...tersimpan, ...TERISI_PANITIA.filter((b) => !(b.orang in karbon))];
    // Orang yang baru disimpan dan sebelumnya belum lengkap (termasuk Rani di bawah lipatan) menambah hitungan Terisi.
    const tambah = Object.keys(karbon).filter((o) => cariBaris(o)?.kg === undefined).length;
    const kelompok = DAFTAR_INTERN.map((b) => (b.orang in karbon ? { ...b, kg: karbon[b.orang], belum: undefined } : b));
    const tambahKelompok = DAFTAR_INTERN.filter((b) => b.belum && b.orang in karbon).length;
    return { belum, terisi, kelompok, terisiTotal: REKAP_ISIAN.terisiAwal + tambah, belumTotal: REKAP_ISIAN.total - REKAP_ISIAN.terisiAwal - tambah, terisiKelompok: TEKS_KARBON.internTerisiAwal + tambahKelompok };
  }, [karbon]);

  const kembali = app(intern ? RP.beranda : RP.hub);
  const judul = <TopBar judul={TEKS_KARBON.judul} kembaliKe={kembali} />;

  if (awal === "memuat") {
    return (
      <>
        {judul}
        <div className={s.layar} role="status" aria-label="Memuat daftar isian">
          <SkeletonRingkas />
          {[0, 1, 2, 3, 4].map((i) => <SkeletonBaris key={i} />)}
        </div>
      </>
    );
  }

  const semua = awal === "semua";
  const terisiTotal = semua ? REKAP_ISIAN.total : data.terisiTotal;
  const belumTotal = semua ? 0 : data.belumTotal;
  const rows: BarisIsian[] =
    tab === "kelompok" ? data.kelompok : tab === "semua" ? [...data.belum, ...data.terisi] : tab === "terisi" ? data.terisi : semua ? [] : data.belum;
  const kunci = cari.trim().toLowerCase();
  const tampil = kunci ? rows.filter((b) => b.nama.toLowerCase().includes(kunci)) : rows;

  const ringkasan = intern && tab === "kelompok"
    ? { hitungan: `${data.terisiKelompok} dari ${TEKS_KARBON.internTotal} terisi`, nilai: data.terisiKelompok / TEKS_KARBON.internTotal }
    : { hitungan: `${terisiTotal} dari ${REKAP_ISIAN.total} terisi`, nilai: terisiTotal / REKAP_ISIAN.total };

  const pilihan = intern
    ? [{ nilai: "kelompok" as Tab, label: `${TEKS_KARBON.internFilter} (${TEKS_KARBON.internTotal})` }, { nilai: "semua" as Tab, label: `Semua (${REKAP_ISIAN.total})` }]
    : [{ nilai: "belum" as Tab, label: `Belum lengkap (${belumTotal})` }, { nilai: "terisi" as Tab, label: `Terisi (${terisiTotal})` }];
  if (tabAwal === "terisi") pilihan.reverse();

  return (
    <>
      {judul}
      <div className={s.layar}>
        {intern ? (
          <>
            <div><LencanaIntern /></div>
            <p className={gabung(teks.bodyS, s.redup)}>{TEKS_KARBON.internKeterangan}</p>
          </>
        ) : null}
        {awal === "offline" ? <Banner jenis="offline">{REKAP_ISIAN.offline}</Banner> : null}
        <Ringkasan hitungan={ringkasan.hitungan} nilai={ringkasan.nilai} label="Isian jejak karbon terisi" keterangan={semua ? TEKS_KARBON.semuaKeterangan : REKAP_ISIAN.batasPerangkat} />
        {!intern && !semua ? (
          <div className={s.daftar}>
            <BarisIkon
              ikon={{ ui: "bus" }}
              judul={TEKS_KARBON.rombonganJudul}
              sub={ROMBONGAN.teksDaftar}
              href={app(`${RP.karbon}/rombongan`)}
              kanan={<Chip nada="sukses" ikon="check-circle">Terisi</Chip>}
              tanpaPanah
            />
          </div>
        ) : null}
        <TabSegmen label="Saring daftar" pilihan={pilihan} nilai={tab} onPilih={setTab} />
        {semua && tab === "belum" ? (
          <KeadaanKosong ikon="leaf" judul={REKAP_ISIAN.semuaTerisi} isi={TEKS_KARBON.semuaIsi} />
        ) : (
          <>
            <label className={s.cari}>
              <Ikon nama="magnifying-glass" />
              <input type="search" placeholder="Cari nama" aria-label="Cari nama" value={cari} onChange={(e) => setCari(e.target.value)} />
            </label>
            <div className={s.daftar}>
              {tampil.length ? (
                tampil.map((b) => <BarisOrang key={b.orang} baris={b} offline={awal === "offline"} />)
              ) : (
                <p className={s.kosongDaftar}>Tidak ada nama yang cocok.</p>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}

/** [82621] Peserta biasa membuka Isi jejak karbon. */
export function BukanPetugas() {
  return (
    <>
      <TopBar judul={TEKS_KARBON.judul} kembaliKe={app(RP.beranda)} />
      <KeadaanKosong ikon="lock-simple" judul={TEKS_KARBON.bukanJudul} isi={TEKS_KARBON.bukanIsi} />
    </>
  );
}

export const KarbonDaftar = () => <DaftarKarbon />;
export const KarbonTersimpan = () => <DaftarKarbon awal="tersimpan" />;
export const KarbonOffline = () => <DaftarKarbon awal="offline" />;
export const KarbonMemuat = () => <DaftarKarbon awal="memuat" />;
export const KarbonSemuaTerisi = () => <DaftarKarbon awal="semua" />;
export const KarbonIntern = () => <DaftarKarbon mode="intern" />;
export const KarbonBukanPetugas = () => <BukanPetugas />;
