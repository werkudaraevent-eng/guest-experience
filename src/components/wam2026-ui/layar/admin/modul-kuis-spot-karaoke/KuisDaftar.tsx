"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { teks } from "../../../theme/Tema";
import { Chip, Tombol, TombolTautan } from "../../../ui";
import { admin } from "../../rute";
import { KartuAdmin, MemuatKartu, TAB_MODUL_ACARA, useKeadaanDemo } from "../bersama/Kerangka";
import { KUIS_AWAL, PENANDA_TOKEN, type Kuis } from "./data-lokal";
import { BannerPeringatan, HalamanModul, InputHitung, KosongAdmin } from "./KomponenLokal";
import { tokoKuis, useToko } from "./toko";
import g from "./kuis-daftar.module.css";

/* Admin Kuis live · Daftar (65660), Kosong dan modul mati (65756). */

export const REMAH_KUIS = ["WAM", "Untuk peserta", "Modul acara", "Kuis live"];
export const KET_KUIS = "Kuis per kelompok di layar besar: soal, pengendali (MC), tautan layar, dan hasil per tim.";

const CARA = [
  "Buat kuis dan tulis 18 soalnya (4 pilihan, satu benar). Susunan level: 5 mudah, 5 sedang, 5 sulit, 3 sangat sulit; urutannya otomatis dari mudah ke sangat sulit.",
  "Pilih pengendali (MC). Pemegang akses WAM selalu bisa mengendalikan; Panitia WAM saja tidak cukup.",
  "Buat tautan layar besar dan buka di laptop proyektor (sekali klik di layar untuk menyalakan suara).",
  "Mulai permainan. Pengendali membuka Kendalikan kuis di Beranda aplikasi, lalu menekan Lanjut: Buka lobi. Peserta mendapat notifikasi Kuis dimulai, lalu masuk bersama kelompoknya lewat sesi Kuis di Agenda.",
  "Setelah selesai, lihat hasil per tim dan rincian sumbangan tiap anggota untuk hadiah (bisa diunduh).",
];

export const penandaToken = (token: string) => PENANDA_TOKEN[token] ?? token.slice(-4);

export const ringkasKuis = (k: Kuis) =>
  `${k.soal.length} soal · ${k.pengendali.length} pengendali · ${k.permainan.filter((p) => p.status === "selesai").length} permainan`;

/** Keadaan kosong demo: daftar dikosongkan sekali, lalu kembali ke data awal saat keluar dari keadaan itu. */
let demoKosong = false;

export function KuisDaftar() {
  const keadaan = useKeadaanDemo();
  const router = useRouter();
  const daftar = useToko(tokoKuis);
  const [judul, setJudul] = useState("Kuis WAM 2026");
  const [memuat, setMemuat] = useState(false);

  useEffect(() => {
    if (keadaan === "kosong") { demoKosong = true; tokoKuis.setel([]); }
    else if (demoKosong) { demoKosong = false; tokoKuis.setel(KUIS_AWAL); }
  }, [keadaan]);

  const modulMati = keadaan === "kosong";

  const buat = () => {
    const nama = judul.trim();
    if (!nama) return;
    setMemuat(true);
    const id = `kuis-${Date.now().toString(36)}`;
    setTimeout(() => {
      tokoKuis.ubah((d) => [{ id, judul: nama, soal: [], pengendali: [], permainan: [], token: null }, ...d]);
      setMemuat(false);
      router.push(admin(`modul-acara/kuis-live/${id}`));
    }, 400);
  };

  return (
    <HalamanModul remah={REMAH_KUIS} judul="Kuis live" keterangan={KET_KUIS} tab={TAB_MODUL_ACARA}>
      {modulMati ? (
        <BannerPeringatan>
          Modul mati. Kuis live tidak tampil di aplikasi (sesi Kuis di Agenda, layar besar) sampai modul Kuis live dinyalakan di Pengaturan. Soal dan pengendali tetap bisa disiapkan.
        </BannerPeringatan>
      ) : (
        <KartuAdmin aria-labelledby="kuis-cara">
          <h2 id="kuis-cara" className={teks.heading2}>Cara memakai</h2>
          <ol className={g.cara}>
            {CARA.map((c, i) => (
              <li key={i} className={g.caraBaris}><span className={g.caraNo} aria-hidden>{i + 1}</span><span>{c}</span></li>
            ))}
          </ol>
        </KartuAdmin>
      )}

      <KartuAdmin aria-labelledby="kuis-baru">
        <h2 id="kuis-baru" className={teks.heading2}>Kuis baru</h2>
        <div className={g.baruBaris}>
          <InputHitung label="Judul" nilai={judul} onUbah={setJudul} maks={80} />
          <Tombol className={g.baruTombol} onClick={buat} memuat={memuat} disabled={!judul.trim()}>Buat kuis</Tombol>
        </div>
      </KartuAdmin>

      {keadaan === "memuat" ? (
        <><MemuatKartu /><MemuatKartu /></>
      ) : daftar.length === 0 ? (
        <KosongAdmin ikon="target" judul="Belum ada kuis" isi="Buat kuis pertama dengan judul di atas, lalu tulis soalnya." />
      ) : (
        daftar.map((k) => {
          const lobi = k.permainan.find((p) => p.status === "lobi");
          return (
            <KartuAdmin key={k.id} aria-label={k.judul}>
              <div className={g.kuisKepala}>
                <h2 className={teks.heading2}>{k.judul}</h2>
                <TombolTautan varian="secondary" href={admin(`modul-acara/kuis-live/${k.id}`)} aria-label={`Buka ${k.judul}`}>Buka</TombolTautan>
              </div>
              <div className={g.chipBaris}>
                {lobi ? <Chip nada="sukses">Permainan {lobi.nomor} · Lobi terbuka</Chip> : <Chip>Belum ada permainan berjalan</Chip>}
                {k.token ? <Chip nada="primary">Layar besar ••••{penandaToken(k.token)}</Chip> : <Chip nada="peringatan">Belum ada tautan layar besar</Chip>}
              </div>
              <p className={g.ringkas}>{ringkasKuis(k)}</p>
            </KartuAdmin>
          );
        })
      )}
    </HalamanModul>
  );
}
