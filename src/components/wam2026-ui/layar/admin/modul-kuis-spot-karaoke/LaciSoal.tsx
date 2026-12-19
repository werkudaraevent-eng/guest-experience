"use client";

import { useState } from "react";
import { Ikon, Tombol } from "../../../ui";
import { Laci, Pilihan, gayaAdmin, simpanTiruan } from "../bersama/Kerangka";
import { HURUF, LEVEL, type Level, type Soal } from "./data-lokal";
import { InputHitung } from "./KomponenLokal";
import g from "./kuis-detail.module.css";

/* Laci Ubah soal (66298): level, soal 200 karakter, empat pilihan 80 karakter, tandai satu yang benar. */

export type SoalDraf = Omit<Soal, "id">;

const kosong = (level: Level): SoalDraf => ({ level, teks: "", pilihan: ["", "", "", ""], benar: 0 });

export function LaciSoal({ terbuka, onTutup, soal, nomor, onSimpan }: {
  terbuka: boolean; onTutup: () => void; soal: Soal | null; nomor: number; onSimpan: (d: SoalDraf) => void;
}) {
  const [d, setD] = useState<SoalDraf>(kosong("Mudah"));
  const [memuat, setMemuat] = useState(false);
  const [coba, setCoba] = useState(false);

  // Isi ulang saat laci dibuka atau sumbernya berganti: disesuaikan saat render, bukan di efek.
  const [lalu, setLalu] = useState({ terbuka: false, soal });
  if (lalu.terbuka !== terbuka || lalu.soal !== soal) {
    setLalu({ terbuka, soal });
    if (terbuka) {
      setD(soal ? { level: soal.level, teks: soal.teks, pilihan: [...soal.pilihan], benar: soal.benar } : kosong("Mudah"));
      setCoba(false);
      setMemuat(false);
    }
  }

  const isi = d.pilihan.map((p) => p.trim().toLowerCase());
  const pilihanSah = isi.every(Boolean) && new Set(isi).size === 4;
  const soalSah = d.teks.trim().length > 0;

  const simpan = async () => {
    setCoba(true);
    if (!pilihanSah || !soalSah) return;
    setMemuat(true);
    await simpanTiruan(false, 500);
    setMemuat(false);
    onSimpan({ ...d, teks: d.teks.trim(), pilihan: d.pilihan.map((p) => p.trim()) as SoalDraf["pilihan"] });
  };

  const ubahPilihan = (i: number, v: string) => setD((x) => {
    const p = [...x.pilihan] as SoalDraf["pilihan"];
    p[i] = v;
    return { ...x, pilihan: p };
  });

  return (
    <Laci
      terbuka={terbuka}
      onTutup={onTutup}
      judul={soal ? "Ubah soal" : "Tambah soal"}
      keterangan={`Soal ${nomor} · level ${d.level}`}
      kaki={<><Tombol varian="secondary" onClick={onTutup}>Batal</Tombol><Tombol onClick={simpan} memuat={memuat}>Simpan soal</Tombol></>}
    >
      <Pilihan label="Level" value={d.level} onChange={(e) => setD((x) => ({ ...x, level: e.target.value as Level }))} pilihan={LEVEL} bantuan="Mudah 15 detik · Sedang 20 · Sulit 30 · Sangat sulit 40." />
      <InputHitung label="Soal" nilai={d.teks} onUbah={(v) => setD((x) => ({ ...x, teks: v }))} maks={200} multibaris galat={coba && !soalSah ? "Tulis soalnya dulu." : undefined} />
      <p className={gayaAdmin.labelBagian} id="label-pilihan">Pilihan (tandai satu yang benar)</p>
      <div role="radiogroup" aria-labelledby="label-pilihan" className={g.pilihanDaftar}>
        {HURUF.map((h, i) => {
          const benar = d.benar === i;
          return (
            <div key={h} className={g.pilihanBaris}>
              <button
                type="button" role="radio" aria-checked={benar} aria-label={`Tandai pilihan ${h} sebagai jawaban benar`}
                className={benar ? g.tandaBenar : g.tanda} onClick={() => setD((x) => ({ ...x, benar: i as SoalDraf["benar"] }))}
              >
                <Ikon nama={benar ? "check-circle" : "target"} ukuran={24} />
              </button>
              <InputHitung label={`Pilihan ${h}`} nilai={d.pilihan[i]} onUbah={(v) => ubahPilihan(i, v)} maks={80} />
            </div>
          );
        })}
      </div>
      <p className={coba && !pilihanSah ? g.bantuGalat : g.bantu} role={coba && !pilihanSah ? "alert" : undefined}>
        Empat pilihan harus berbeda. Benar 300 sampai 500 poin, makin cepat makin besar. Salah atau tidak menjawab 0 poin.
      </p>
    </Laci>
  );
}
