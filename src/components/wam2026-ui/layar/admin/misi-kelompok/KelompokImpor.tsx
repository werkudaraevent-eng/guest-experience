"use client";

import { useState } from "react";
import { KELOMPOK, PESERTA } from "../../../data/orang";
import type { IdKelompok } from "../../../data/types";
import { teks } from "../../../theme/Tema";
import { Tombol, TombolTautan } from "../../../ui/dasar";
import { admin } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { KartuAdmin, KepalaKartu, gayaAdmin as k, simpanTiruan, useTos } from "../bersama/Kerangka";
import { CONTOH_IMPOR } from "./data-lokal";
import { Isian } from "./Lokal";
import { kelompokDari, pindahkanOrang, tokoKelompok, useKelompok, type KeadaanKelompok } from "./toko";
import g from "./kelompok.module.css";

/*
 * [22257] Admin · Kelompok · Impor kelompok: tempel tabel dari Excel (Kelompok, Nama kelompok, Nama karyawan,
 * Koordinator), cek per baris, lalu simpan baris yang siap. Sebelum ada yang ditempel, pratinjau memakai contoh desain.
 */

type JenisHasil = "tetap" | "koordinator" | "pindah" | "galat";
type BarisCek = { no: number; kelompok: string; nama: string; koordinator: string; hasil: string; jenis: JenisHasil; orang?: string; ke?: IdKelompok; jadiKoord?: boolean };

const KELAS: Record<JenisHasil, string> = { tetap: g.hasilAbu, koordinator: g.hasilSukses, pindah: g.hasilPindah, galat: g.hasilGalat };

function urai(teksTempel: string): string[][] {
  return teksTempel.split(/\r?\n/).map((b) => b.split("\t").map((x) => x.trim())).filter((b) => b.some(Boolean));
}

function cariPeserta(nama: string) {
  const n = nama.trim().toLowerCase();
  return PESERTA.find((o) => o.nama.toLowerCase() === n) ?? PESERTA.find((o) => o.panggilan.toLowerCase() === n);
}

function cek(baris: string[][], s: KeadaanKelompok): BarisCek[] {
  const sudah = new Map<string, number>();
  const koordDi = new Map<number, number>();
  return baris.map((b, i) => {
    const no = i + 1;
    const [nomorTeks = "", namaKel = "", nama = "", koordTeks = ""] = b;
    const nomor = Number(nomorTeks);
    const kel = KELOMPOK.find((x) => x.nomor === nomor);
    const koord = koordTeks.toLowerCase() === "ya";
    const dasar = { no, kelompok: [nomorTeks, namaKel].filter(Boolean).join(" "), nama, koordinator: koordTeks };
    if (!kel) return { ...dasar, jenis: "galat", hasil: `Nomor kelompok 1 sampai ${KELOMPOK.length}.` };
    const o = cariPeserta(nama);
    if (!o) return { ...dasar, jenis: "galat", hasil: "Nama tidak ada di data peserta." };
    if (sudah.has(o.id)) return { ...dasar, jenis: "galat", hasil: "Satu orang satu kelompok." };
    if (koord && koordDi.has(nomor)) return { ...dasar, jenis: "galat", hasil: `Kelompok ${nomor} sudah punya koordinator di baris ${koordDi.get(nomor)}.` };
    sudah.set(o.id, no);
    if (koord) koordDi.set(nomor, no);
    const asal = kelompokDari(s, o.id);
    const isi = { ...dasar, orang: o.id, ke: kel.id, jadiKoord: koord };
    if (asal === kel.id) return koord ? { ...isi, jenis: "koordinator", hasil: "Koordinator baru" } : { ...isi, jenis: "tetap", hasil: "Tetap di kelompok" };
    const nomorAsal = KELOMPOK.find((x) => x.id === asal)?.nomor;
    return { ...isi, jenis: "pindah", hasil: `Pindah dari Kelompok ${nomorAsal}.${koord ? " Koordinator baru." : ""}` };
  });
}

export function KelompokImpor(_: PropsLayar) {
  const s = useKelompok();
  const [tos, tampilkanTos] = useTos();
  const [tempel, setTempel] = useState("");
  const [memuat, setMemuat] = useState(false);

  const sumber = tempel.trim() ? urai(tempel) : CONTOH_IMPOR;
  const hasil = cek(sumber, s);
  const siap = hasil.filter((b) => b.jenis !== "galat");
  const salah = hasil.length - siap.length;

  async function simpan() {
    setMemuat(true);
    await simpanTiruan();
    setMemuat(false);
    for (const b of siap) {
      if (!b.orang || !b.ke) continue;
      if (b.jenis === "pindah") pindahkanOrang([b.orang], b.ke);
      if (b.jadiKoord) tokoKelompok.atur((x) => ({ ...x, koordinator: { ...x.koordinator, [b.ke!]: b.orang! } }));
    }
    tampilkanTos(salah ? `${siap.length} baris tersimpan. ${salah} baris dilewati.` : `${siap.length} baris tersimpan.`);
    setTempel("");
  }

  return (
    <div className={k.halaman}>
      <div className={k.kepala}>
        <div className={k.kepalaTeks}>
          <h1 className={teks.heading1}>Impor kelompok</h1>
          <p className={`${teks.bodyS} ${k.redup}`}>Tempel tabel kelompok dan anggotanya.</p>
        </div>
        <div className={k.kepalaAksi}>
          <TombolTautan varian="quiet" href={admin("kelompok")}>Kembali ke Kelompok</TombolTautan>
        </div>
      </div>

      <KartuAdmin aria-label="Tempel dari Excel">
        <Isian
          label="Tempel dari Excel"
          multibaris
          value={tempel}
          onUbah={setTempel}
          placeholder="Tempel tabel di sini. Kolom: Kelompok, Nama kelompok, Nama karyawan, Koordinator (ya atau kosong)."
          bantuan="Pola sama dengan impor lain di admin: tempel dari Excel, cek per baris, baru simpan."
        />
      </KartuAdmin>

      <KartuAdmin aria-label="Pratinjau">
        <KepalaKartu judul={`Pratinjau ${hasil.length} baris`} />
        <div className={k.tabelWadah}>
          <table className={k.tabel}>
            <thead>
              <tr><th scope="col">Baris</th><th scope="col">Nama kelompok</th><th scope="col">Nama karyawan</th><th scope="col">Koordinator</th><th scope="col">Hasil cek</th></tr>
            </thead>
            <tbody>
              {hasil.map((b) => (
                <tr key={b.no}>
                  <td className={g.angka}>{b.no}</td>
                  <td>{b.kelompok}</td>
                  <td>{b.nama}</td>
                  <td>{b.koordinator}</td>
                  <td className={KELAS[b.jenis]}>{b.hasil}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className={g.kakiImpor}>
          <p className={g.kakiImporTeks}>Siap disimpan: {siap.length} baris. Perlu diperbaiki: {salah} baris.</p>
          <TombolTautan varian="secondary" href={admin("kelompok")}>Batal</TombolTautan>
          <Tombol memuat={memuat} disabled={siap.length === 0} onClick={simpan}>Simpan impor</Tombol>
        </div>
      </KartuAdmin>
      {tos}
    </div>
  );
}
