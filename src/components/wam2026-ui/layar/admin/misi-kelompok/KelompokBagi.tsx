"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KELOMPOK, cariKelompok } from "../../../data/orang";
import type { IdKelompok } from "../../../data/types";
import { teks } from "../../../theme/Tema";
import { Chip, LencanaKelompok, Switch, Tombol, TombolTautan } from "../../../ui/dasar";
import { admin } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { Dialog, KartuAdmin, KepalaKartu, gayaAdmin as k, simpanTiruan, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { BAGI_KELOMPOK, DASAR_BAGI, TOTAL_BAGI } from "./data-lokal";
import { tokoKelompok, ukuranWajar, useKelompok } from "./toko";
import g from "./kelompok.module.css";

/*
 * [73201] Admin · Bagi kelompok · Dasar dan pratinjau. [73404] ?keadaan=terbitkan membuka konfirmasi.
 * Angka keseimbangan (I dan E, pimpinan, kuesioner) dari desain, masih DRAF; kolom Orang ikut keadaan kelompok.
 */

export function KelompokBagi(_: PropsLayar) {
  const keadaan = useKeadaanDemo();
  const router = useRouter();
  const s = useKelompok();
  const [tos, tampilkanTos] = useTos();
  const [dasar, setDasar] = useState<Record<string, boolean>>(() => Object.fromEntries(DASAR_BAGI.map((d) => [d, true])));
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [memuat, setMemuat] = useState<"bagi" | "terbit" | null>(null);

  useEffect(() => { if (keadaan === "terbitkan") setKonfirmasi(true); }, [keadaan]);

  const ukuran = KELOMPOK.map((x) => s.anggota[x.id].length);
  const total = ukuran.reduce((a, n) => a + n, 0);
  const sama = ukuran.every((n) => n === ukuran[0]);

  async function bagiUlang() {
    setMemuat("bagi");
    await simpanTiruan();
    setMemuat(null);
    const aktif = DASAR_BAGI.filter((d) => dasar[d]);
    tampilkanTos(aktif.length ? `Dibagi ulang dengan dasar ${aktif.join(", ")}.` : "Dibagi ulang secara acak.");
  }

  async function terbitkan() {
    setMemuat("terbit");
    await simpanTiruan();
    setMemuat(null);
    tokoKelompok.atur((x) => ({ ...x, terbit: true }));
    setKonfirmasi(false);
    tampilkanTos(`${KELOMPOK.length} kelompok terbit. Peserta sudah bisa melihatnya.`);
  }

  function lihat(id: IdKelompok) {
    tokoKelompok.atur((x) => ({ ...x, terpilih: id }));
    router.push(admin("kelompok"));
  }

  return (
    <div className={k.halaman}>
      <div className={k.kepala}>
        <div className={k.kepalaTeks}>
          <h1 className={teks.heading1}>Bagi kelompok</h1>
          <p className={`${teks.bodyS} ${k.redup}`}>Sebar {total} peserta ke {KELOMPOK.length} kelompok, {Math.round(total / KELOMPOK.length)} orang per kelompok.</p>
        </div>
        <div className={k.kepalaAksi}>
          <TombolTautan varian="quiet" href={admin("kelompok")}>Kembali ke Kelompok</TombolTautan>
          <Tombol onClick={() => setKonfirmasi(true)}>Terbitkan kelompok</Tombol>
        </div>
      </div>
      <div className={g.chips}>
        <Chip>{KELOMPOK.length} kelompok</Chip>
        <Chip>{total} peserta</Chip>
        <Chip nada={ukuran.every(ukuranWajar) ? "sukses" : "peringatan"}>{sama ? `Semua ${ukuran[0]} orang` : `${Math.min(...ukuran)} sampai ${Math.max(...ukuran)} orang`}</Chip>
        {s.terbit ? <Chip nada="sukses">Sudah terbit</Chip> : <Chip nada="peringatan">Belum terbit</Chip>}
      </div>

      <KartuAdmin aria-label="Dasar pembagian">
        <KepalaKartu judul="Dasar pembagian" aksi={<Tombol varian="secondary" memuat={memuat === "bagi"} onClick={bagiUlang}>Bagi ulang</Tombol>} />
        <div className={g.saklarDaftar}>
          {DASAR_BAGI.map((d) => (
            <div key={d} className={g.saklar}>
              <Switch nyala={dasar[d]} label={d} onUbah={(v) => setDasar((x) => ({ ...x, [d]: v }))} />
              <span aria-hidden>{d}</span>
            </div>
          ))}
        </div>
        <p className={g.redupKecil}>Pimpinan disebar rata. Kalau GM, BOD, HOD, atau Leader rapat dan tidak ikut game, tiap kelompok tetap seimbang.</p>
      </KartuAdmin>

      <div className={k.tabelWadah}>
        <table className={k.tabel}>
          <thead>
            <tr>
              <th scope="col">Kelompok</th><th scope="col">Orang</th><th scope="col">I dan E</th><th scope="col">GM</th><th scope="col">BOD</th>
              <th scope="col">HOD</th><th scope="col">Leader</th><th scope="col">Kuesioner</th><th scope="col"><span className={g.sr}>Aksi</span></th>
            </tr>
          </thead>
          <tbody>
            {BAGI_KELOMPOK.map((b) => {
              const kel = cariKelompok(b.kelompok);
              const n = s.anggota[b.kelompok].length;
              return (
                <tr key={b.kelompok}>
                  <td><span className={g.namaSel}><LencanaKelompok kelompok={{ ...kel, nama: s.nama[kel.id] }} ukuran={28} />{s.nama[kel.id]}</span></td>
                  <td><Chip nada={ukuranWajar(n) ? "sukses" : "peringatan"}>{n} orang</Chip></td>
                  <td>{b.ie}</td>
                  <td className={g.angka}>{b.gm}</td>
                  <td className={g.angka}>{b.bod}</td>
                  <td className={g.angka}>{b.hod}</td>
                  <td className={g.angka}>{b.leader}</td>
                  <td className={g.angka}>{b.kuesioner}</td>
                  <td><div className={k.aksiSel}><Tombol varian="quiet" kecil onClick={() => lihat(b.kelompok)} aria-label={`Lihat anggota ${s.nama[kel.id]}`}>Lihat anggota</Tombol></div></td>
                </tr>
              );
            })}
            <tr className={g.barisTotal}>
              <td>Total</td><td>{total} orang</td><td>{TOTAL_BAGI.ie}</td>
              <td className={g.angka}>{TOTAL_BAGI.gm}</td><td className={g.angka}>{TOTAL_BAGI.bod}</td><td className={g.angka}>{TOTAL_BAGI.hod}</td>
              <td className={g.angka}>{TOTAL_BAGI.leader}</td><td className={g.angka}>{TOTAL_BAGI.kuesioner}</td><td />
            </tr>
          </tbody>
        </table>
      </div>
      <p className={g.redupKecil}>Skor kuesioner 0 sampai 100: makin tinggi, jawaban anggota makin saling melengkapi. Cara hitung masih DRAF. Pindahkan orang lewat Lihat anggota, sama seperti di halaman Kelompok.</p>

      <Dialog
        terbuka={konfirmasi}
        onTutup={() => setKonfirmasi(false)}
        judul={`Terbitkan ${KELOMPOK.length} kelompok?`}
        kaki={
          <>
            <Tombol varian="quiet" onClick={() => setKonfirmasi(false)}>Batal</Tombol>
            <Tombol memuat={memuat === "terbit"} onClick={terbitkan}>Terbitkan</Tombol>
          </>
        }
      >
        <p>Semua {total} peserta langsung melihat kelompok dan anggotanya di aplikasi. Kamu masih bisa memindahkan orang sesudahnya.</p>
      </Dialog>
      {tos}
    </div>
  );
}
