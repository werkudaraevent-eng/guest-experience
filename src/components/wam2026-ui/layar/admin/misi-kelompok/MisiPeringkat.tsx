"use client";

import { useEffect, useRef, useState } from "react";
import { KELOMPOK, cariKelompok } from "../../../data/orang";
import type { IdKelompok } from "../../../data/types";
import { Tombol } from "../../../ui/dasar";
import type { PropsLayar } from "../../tipe";
import { IkonAksi, KartuAdmin, KepalaKartu, Pilihan, simpanTiruan, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { Isian } from "./Lokal";
import { KerangkaMisi } from "./MisiBersama";
import { tokoMisi, useMisi, type CatatanPoin } from "./toko";
import m from "./misi.module.css";

/*
 * [65372] Admin · Misi · Peringkat dan poin: beri poin manual (tambahan atau koreksi, boleh minus), catatan poin
 * yang bisa dihapus, dan peringkat 6 kelompok yang ikut berubah (juga dari persetujuan di Tinjauan).
 */

const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const dua = (n: number) => String(n).padStart(2, "0");
function waktuSekarang(): string {
  const d = new Date();
  return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${dua(d.getHours())}.${dua(d.getMinutes())}`;
}

export function MisiPeringkat(_: PropsLayar) {
  const keadaan = useKeadaanDemo();
  const s = useMisi();
  const [tos, tampilkanTos] = useTos();
  const [kelompok, setKelompok] = useState<IdKelompok | "">("");
  const [poin, setPoin] = useState("100");
  const [alasan, setAlasan] = useState("Bantu panitia di meja registrasi");
  const [galat, setGalat] = useState<{ kelompok?: string; poin?: string; alasan?: string }>({});
  const [memuat, setMemuat] = useState(false);
  const gagalBerikut = useRef(false);

  useEffect(() => { gagalBerikut.current = keadaan === "gagal-simpan"; }, [keadaan]);

  async function beri() {
    const g: typeof galat = {};
    const n = Number(poin);
    if (!kelompok) g.kelompok = "Pilih kelompok.";
    if (!poin.trim() || !Number.isInteger(n) || n === 0) g.poin = "Isi poin dalam angka bulat, boleh minus.";
    if (!alasan.trim()) g.alasan = "Tulis alasannya.";
    setGalat(g);
    if (g.kelompok || g.poin || g.alasan || !kelompok) return;
    setMemuat(true);
    const gagal = gagalBerikut.current;
    gagalBerikut.current = false;
    try {
      await simpanTiruan(gagal);
    } catch {
      setMemuat(false);
      tampilkanTos("Poin belum tersimpan. Coba lagi.", true);
      return;
    }
    setMemuat(false);
    const baru: CatatanPoin = { id: `c${Date.now()}`, kelompok, poin: n, alasan: alasan.trim(), waktu: waktuSekarang() };
    tokoMisi.atur((st) => ({ ...st, catatan: [baru, ...st.catatan], poin: { ...st.poin, [kelompok]: st.poin[kelompok] + n } }));
    tampilkanTos(`${n > 0 ? "+" : ""}${n} poin masuk ke Kelompok ${cariKelompok(kelompok).nama}.`);
    setKelompok("");
    setPoin("");
    setAlasan("");
  }

  async function hapus(c: CatatanPoin) {
    await simpanTiruan(false, 300);
    tokoMisi.atur((st) => ({ ...st, catatan: st.catatan.filter((x) => x.id !== c.id), poin: { ...st.poin, [c.kelompok]: st.poin[c.kelompok] - c.poin } }));
    tampilkanTos(`Poin manual Kelompok ${cariKelompok(c.kelompok).nama} dihapus dari peringkat.`);
  }

  const peringkat = [...KELOMPOK].sort((a, b) => s.poin[b.id] - s.poin[a.id] || a.nomor - b.nomor);

  return (
    <KerangkaMisi>
      <KartuAdmin aria-label="Beri poin manual">
        <KepalaKartu judul="Beri poin manual" keterangan="Untuk tambahan atau koreksi poin kelompok. Poin masuk ke peringkat dan tercatat di bawah." />
        <div className={m.formPoin}>
          <div>
            <Pilihan
              label="Kelompok"
              value={kelompok}
              onChange={(e) => setKelompok(e.target.value as IdKelompok | "")}
              pilihan={[{ nilai: "", label: "Pilih kelompok" }, ...KELOMPOK.map((k) => ({ nilai: k.id, label: `Kelompok ${k.nama}` }))]}
              aria-invalid={galat.kelompok ? true : undefined}
            />
            {galat.kelompok ? <p className={m.galatKecil}>{galat.kelompok}</p> : null}
          </div>
          <Isian label="Poin" inputMode="numeric" value={poin} onUbah={setPoin} galat={galat.poin} />
          <Isian label="Alasan" multibaris maks={200} value={alasan} onUbah={setAlasan} galat={galat.alasan} />
          <div className={m.formPoinTombol}>
            <Tombol memuat={memuat} onClick={beri}>Beri poin</Tombol>
          </div>
        </div>
        {s.catatan.map((c) => (
          <div key={c.id} className={m.catatan}>
            <div className={m.catatanTeks}>
              <span className={m.catatanJudul}>Kelompok {cariKelompok(c.kelompok).nama} · {c.poin > 0 ? "+" : ""}{c.poin}</span>
              <span className={m.meta}>{c.alasan} · {c.waktu}</span>
            </div>
            <IkonAksi ikon="trash" label={`Hapus poin manual Kelompok ${cariKelompok(c.kelompok).nama}`} onClick={() => hapus(c)} />
          </div>
        ))}
      </KartuAdmin>

      <KartuAdmin aria-label="Peringkat">
        <KepalaKartu judul={`Peringkat (${KELOMPOK.length} kelompok)`} />
        <ol className={m.peringkat}>
          {peringkat.map((k, i) => (
            <li key={k.id} className={m.peringkatBaris}>
              <span className={m.peringkatNo}>{i + 1}</span>
              <span className={m.peringkatNama}>Kelompok {k.nama}</span>
              <span className={m.peringkatPoin}>{s.poin[k.id]} poin</span>
            </li>
          ))}
        </ol>
      </KartuAdmin>
      {tos}
    </KerangkaMisi>
  );
}
