"use client";

import { useState } from "react";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, Tombol } from "../../../ui";
import { HalamanKelola, KartuAdmin, TAB_ISI_ACARA, gayaAdmin as k, simpanTiruan, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { Isian, KosongKartu, Pemberitahuan, gabung } from "./Bagian";
import { KAMAR_AWAL, TEKS_KAMAR, type KamarAdmin } from "./data-lokal";
import s from "./isi-acara.module.css";

/*
 * Isi acara → Kamar (desain 34): Daftar 62110, Mengubah catatan 62255, Belum terbit dari HR 62406.
 * Lantai dan catatan per kamar disimpan tiruan di memori. Pembagian kamar milik HR (Kuesioner → Kamar).
 */

type Isi = { lantai: string; catatan: string };
type Status = "diam" | "menyimpan" | "tersimpan";

export function Kamar() {
  const keadaan = useKeadaanDemo();
  const [tos, tampilkanTos] = useTos();
  const [kamar, setKamar] = useState<KamarAdmin[]>(KAMAR_AWAL);
  const [draf, setDraf] = useState<Record<string, Isi>>(() => Object.fromEntries(KAMAR_AWAL.map((x) => [x.nomor, { lantai: x.lantai, catatan: x.catatan }])));
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [cari, setCari] = useState("");
  const [filter, setFilter] = useState<"semua" | "tanpa-lantai" | "kosong">("semua");
  const [terbit, setTerbit] = useState(true);

  const [keadaanLalu, setKeadaanLalu] = useState<string | null>(null);
  if (keadaan !== keadaanLalu) {
    setKeadaanLalu(keadaan);
    if (keadaan === "belum-terbit") { setTerbit(false); setKamar([]); }
    if (keadaan === "mengubah") {
      // 62255: Kamar 201 baru tersimpan, catatan Kamar 305 sedang diubah.
      setStatus({ "201": "tersimpan" });
      setBanner("Kamar 201 tersimpan");
      setKamar((d) => d.map((x) => (x.nomor === "305" ? { ...x, catatan: "" } : x)));
    }
  }

  const kotor = (x: KamarAdmin) => {
    const d = draf[x.nomor];
    return Boolean(d) && (d.lantai.trim() !== x.lantai || d.catatan.trim() !== x.catatan);
  };

  function ubah(nomor: string, bagian: Partial<Isi>) {
    setDraf((d) => ({ ...d, [nomor]: { ...d[nomor], ...bagian } }));
    setStatus((st) => ({ ...st, [nomor]: "diam" }));
  }

  async function simpan(x: KamarAdmin) {
    const d = draf[x.nomor];
    setStatus((st) => ({ ...st, [x.nomor]: "menyimpan" }));
    await simpanTiruan(false, 400);
    setKamar((daftar) => daftar.map((y) => (y.nomor === x.nomor ? { ...y, lantai: d.lantai.trim(), catatan: d.catatan.trim() } : y)));
    setStatus((st) => ({ ...st, [x.nomor]: "tersimpan" }));
    setBanner(`Kamar ${x.nomor} tersimpan`);
  }

  const q = cari.trim().toLowerCase();
  const tampil = kamar.filter((x) => {
    if (filter === "tanpa-lantai" && x.lantai) return false;
    if (filter === "kosong" && x.penghuni.trim()) return false;
    return !q || `kamar ${x.nomor} ${x.penghuni}`.toLowerCase().includes(q);
  });
  const keHr = () => tampilkanTos("Kuesioner → Kamar ada di Admin Pra WAM. Belum tersambung di prototipe ini.");

  return (
    <HalamanKelola
      remah={["WAM", "Untuk peserta", "Isi acara", "Kamar"]}
      judul="Kamar"
      keterangan={TEKS_KAMAR.keterangan}
      aksi={<Tombol varian="secondary" onClick={keHr}>Atur pembagian</Tombol>}
      tab={TAB_ISI_ACARA}
    >
      {banner ? <Pemberitahuan jenis="sukses">{banner}</Pemberitahuan> : null}

      <div className={s.ringkas}>
        <p className={gabung(teks.bodyM, s.teksUtama)}>{terbit ? TEKS_KAMAR.ringkas : TEKS_KAMAR.kosongRingkas}</p>
        {terbit ? <Chip nada="sukses">Terbit dari HR</Chip> : <Chip>Belum diterbitkan HR</Chip>}
      </div>

      {!terbit ? (
        <KartuAdmin>
          <KosongKartu
            ikon="buildings"
            judul={TEKS_KAMAR.kosongJudul}
            isi={TEKS_KAMAR.kosongTeks}
            aksi={<Tombol onClick={keHr}>{TEKS_KAMAR.kosongAksi}</Tombol>}
          />
        </KartuAdmin>
      ) : (
        <>
          <p className={gabung(teks.bodyS, k.redup)}>{TEKS_KAMAR.hotel}</p>
          <div className={s.kamarCari}>
            <Isian label="Cari kamar atau nama" labelTersembunyi nilai={cari} onUbah={setCari} placeholder="Cari kamar atau nama" type="search" />
            <div className={s.chipBaris} role="group" aria-label="Saring kamar">
              {TEKS_KAMAR.filter.map((f) => (
                <Chip key={f.id} terpilih={filter === f.id} onClick={() => setFilter(f.id as typeof filter)}>{f.label}</Chip>
              ))}
            </div>
          </div>

          <div className={s.kamarTabel} role="table" aria-label="Daftar kamar">
            <div className={s.kamarKepala} role="row">
              <span role="columnheader">Kamar</span>
              <span role="columnheader">Penghuni</span>
              <span role="columnheader">Lantai</span>
              <span role="columnheader">Catatan</span>
              <span role="columnheader"><span className={s.tersembunyi}>Simpan</span></span>
            </div>
            {tampil.map((x) => {
              const d = draf[x.nomor];
              const st = status[x.nomor] ?? "diam";
              const ubahan = kotor(x);
              return (
                <div key={x.nomor} className={s.kamarBaris} role="row">
                  <div className={s.kamarNomor} role="cell">
                    <span className={teks.title}>Kamar {x.nomor}</span>
                    <span className={gabung(teks.bodyS, k.redup)}>{x.tipe} · {x.terisi}</span>
                  </div>
                  <span className={teks.bodyS} role="cell">{x.penghuni || "Kosong"}</span>
                  <div role="cell">
                    <Isian label={`Lantai kamar ${x.nomor}`} labelTersembunyi nilai={d.lantai} onUbah={(v) => ubah(x.nomor, { lantai: v.replace(/[^0-9]/g, "") })} placeholder="Belum diisi" inputMode="numeric" maxLength={3} />
                  </div>
                  <div role="cell">
                    <Isian label={`Catatan kamar ${x.nomor}`} labelTersembunyi nilai={d.catatan} onUbah={(v) => ubah(x.nomor, { catatan: v })} placeholder="Boleh kosong" />
                  </div>
                  <div role="cell">
                    {st === "tersimpan" && !ubahan ? (
                      <span className={gabung(teks.bodyS, s.imporSiap)} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                        <Ikon nama="check" ukuran={16} />Tersimpan
                      </span>
                    ) : (
                      <Tombol onClick={() => simpan(x)} disabled={!ubahan} memuat={st === "menyimpan"} aria-label={`Simpan kamar ${x.nomor}`}>Simpan</Tombol>
                    )}
                  </div>
                </div>
              );
            })}
            {tampil.length === 0 ? <p className={gabung(teks.bodyM, k.redup)}>Tidak ada kamar yang cocok.</p> : null}
          </div>
        </>
      )}
      {tos}
    </HalamanKelola>
  );
}
