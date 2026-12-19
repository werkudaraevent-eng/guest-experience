"use client";

import { useState } from "react";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, Tombol } from "../../../ui";
import { Dialog, HalamanKelola, IkonAksi, KartuAdmin, Pilihan, TAB_ISI_ACARA, gayaAdmin as k, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { BarisSaklar, Isian, KosongKartu, LabelBagian, LaciLebar, gabung } from "./Bagian";
import { JENIS_PANDUAN, PANDUAN_AWAL, TEKS_PANDUAN, type PanduanAdmin } from "./data-lokal";
import s from "./isi-acara.module.css";

/*
 * Isi acara → Panduan (desain 34): Daftar 63225, Ubah panduan 63339, Kosong 63515.
 * Berkas hanya nama tiruan; tidak ada unggahan sungguhan.
 */

const EMPAT: Omit<PanduanAdmin, "id">[] = PANDUAN_AWAL.map(({ id: _id, ...p }) => ({ ...p, isi: "", terbit: false, berkas: undefined }));

const PRATINJAU = "Pratinjau berkas belum tersedia di prototipe ini.";

function LaciPanduan({ terbuka, awal, onTutup, onSimpan, onInfo }: { terbuka: boolean; awal: PanduanAdmin | null; onTutup: () => void; onSimpan: (p: PanduanAdmin) => void; onInfo: (pesan: string) => void }) {
  const [isi, setIsi] = useState<PanduanAdmin | null>(awal);
  const [coba, setCoba] = useState(false);
  // Isi ulang saat laci dibuka atau sumbernya berganti: disesuaikan saat render, bukan di efek.
  const [lalu, setLalu] = useState({ terbuka: false, awal });
  if (lalu.terbuka !== terbuka || lalu.awal !== awal) {
    setLalu({ terbuka, awal });
    if (terbuka) { setIsi(awal); setCoba(false); }
  }
  if (!isi) return null;
  const set = <K extends keyof PanduanAdmin>(kunci: K, nilai: PanduanAdmin[K]) => setIsi((x) => (x ? { ...x, [kunci]: nilai } : x));
  const baru = isi.id.startsWith("baru");
  const galatJudul = !isi.judul.trim() ? "Tulis judul panduan" : undefined;
  const simpan = () => { setCoba(true); if (!galatJudul) onSimpan({ ...isi, judul: isi.judul.trim() }); };

  return (
    <LaciLebar
      terbuka={terbuka}
      onTutup={onTutup}
      lebar={520}
      judul={baru ? "Tambah panduan" : "Ubah panduan"}
      keterangan={TEKS_PANDUAN.ubahKeterangan}
      kaki={<><Tombol varian="secondary" onClick={onTutup}>Tutup</Tombol><Tombol onClick={simpan}>Simpan</Tombol></>}
    >
      <form className={s.formKolom} onSubmit={(e) => { e.preventDefault(); simpan(); }} noValidate>
        <Pilihan label="Jenis" pilihan={JENIS_PANDUAN} value={isi.jenis} onChange={(e) => set("jenis", e.target.value)} />
        <Isian label="Judul" nilai={isi.judul} onUbah={(v) => set("judul", v)} batas={100} galat={coba ? galatJudul : undefined} />
        <Isian label="Isi singkat (boleh kosong)" nilai={isi.isi} onUbah={(v) => set("isi", v)} batas={8000} multibaris bantuan={TEKS_PANDUAN.bantuIsi} />
        <Isian label="Urutan" nilai={String(isi.urutan)} onUbah={(v) => set("urutan", Number(v.replace(/[^0-9]/g, "")) || 0)} inputMode="numeric" />
        <BarisSaklar judul="Terbit" keterangan={TEKS_PANDUAN.terbitTeks} nyala={isi.terbit} onUbah={(v) => set("terbit", v)} />
        <LabelBagian>Berkas</LabelBagian>
        <div className={s.berkas}>
          <span className={s.berkasIkon} aria-hidden><Ikon nama="file-text" ukuran={24} /></span>
          <div className={s.berkasTeks}>
            <span className={teks.title}>{isi.berkas ?? "Belum ada berkas"}</span>
            <span className={gabung(teks.bodyS, k.redup)}>{baru ? `${TEKS_PANDUAN.ubahKeterangan} ${TEKS_PANDUAN.bantuBerkas}` : TEKS_PANDUAN.bantuBerkas}</span>
          </div>
          <div className={s.berkasAksi}>
            {isi.berkas ? (
              <>
                <Tombol varian="secondary" kecil onClick={() => onInfo(PRATINJAU)}>Lihat</Tombol>
                <Tombol varian="secondary" kecil onClick={() => set("berkas", `${isi.judul.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-baru.pdf`)}>Ganti</Tombol>
                <button type="button" className={gabung(s.tombolTeks, s.tombolTeksKecil, s.tombolBahaya)} onClick={() => set("berkas", undefined)}>Hapus berkas</button>
              </>
            ) : (
              <Tombol varian="secondary" kecil disabled={baru} onClick={() => set("berkas", `${isi.judul.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "panduan"}.pdf`)}>Unggah</Tombol>
            )}
          </div>
        </div>
      </form>
    </LaciLebar>
  );
}

export function Panduan() {
  const keadaan = useKeadaanDemo();
  const [tos, tampilkanTos] = useTos();
  const [daftar, setDaftar] = useState<PanduanAdmin[]>(PANDUAN_AWAL);
  const [ubah, setUbah] = useState<PanduanAdmin | null>(null);
  const [hapusId, setHapusId] = useState<string | null>(null);

  const [keadaanLalu, setKeadaanLalu] = useState<string | null>(null);
  if (keadaan !== keadaanLalu) {
    setKeadaanLalu(keadaan);
    if (keadaan === "kosong") setDaftar([]);
    if (keadaan === "ubah") setUbah(PANDUAN_AWAL[0]);
  }

  const tambahBaru = () => setUbah({ id: `baru-${Date.now()}`, jenis: "Denah", judul: "", isi: "", urutan: daftar.length + 1, terbit: false });

  function simpan(p: PanduanAdmin) {
    const ada = daftar.some((x) => x.id === p.id);
    const tetap = ada ? p : { ...p, id: p.id.replace("baru", "p") };
    setDaftar((d) => (ada ? d.map((x) => (x.id === p.id ? tetap : x)) : [...d, tetap]));
    setUbah(null);
    tampilkanTos(ada ? `${p.judul} tersimpan.` : `${p.judul} ditambahkan. Unggah berkasnya lewat Ubah.`);
  }

  const urut = [...daftar].sort((a, b) => a.urutan - b.urutan);

  return (
    <HalamanKelola
      remah={["WAM", "Untuk peserta", "Isi acara", "Panduan"]}
      judul="Panduan"
      keterangan={TEKS_PANDUAN.keterangan}
      aksi={daftar.length > 0 ? <Tombol onClick={tambahBaru}>Tambah panduan</Tombol> : undefined}
      tab={TAB_ISI_ACARA}
    >
      {daftar.length === 0 ? (
        <KartuAdmin>
          <KosongKartu
            ikon="file-text"
            judul={TEKS_PANDUAN.kosongJudul}
            isi={TEKS_PANDUAN.kosongTeks}
            aksi={
              <>
                <Tombol onClick={() => { setDaftar(EMPAT.map((p, i) => ({ ...p, id: `p${i + 1}-${Date.now()}` }))); tampilkanTos("Empat panduan dibuat sebagai draf."); }}>Buat empat panduan</Tombol>
                <Tombol varian="secondary" onClick={tambahBaru}>Tambah panduan</Tombol>
              </>
            }
          />
        </KartuAdmin>
      ) : (
        <div className={s.panduanGrid}>
          {urut.map((p) => (
            <KartuAdmin key={p.id}>
              <div className={s.panduanKepala}>
                <div>
                  <h2 className={teks.heading2}>{p.judul}</h2>
                  <span className={gabung(teks.bodyS, k.redup)}>{p.jenis} · urutan {p.urutan}</span>
                </div>
                <IkonAksi ikon="pencil-simple" label={`Ubah ${p.judul}`} onClick={() => setUbah(p)} />
                <IkonAksi ikon="trash" label={`Hapus ${p.judul}`} onClick={() => setHapusId(p.id)} />
              </div>
              <p className={gabung(teks.bodyM, !p.isi && k.redup)}>{p.isi || "Belum ada isi"}</p>
              <div className={s.chipBaris}>
                {p.terbit ? <Chip nada="sukses">Terbit</Chip> : <Chip nada="peringatan">Draf</Chip>}
                {p.berkas ? <Chip>{`PDF · ${p.berkas}`}</Chip> : null}
              </div>
              {p.berkas ? (
                <button type="button" className={s.tautan} onClick={() => tampilkanTos(PRATINJAU)}>
                  Lihat berkas<Ikon nama="arrow-square-out" ukuran={16} />
                </button>
              ) : null}
            </KartuAdmin>
          ))}
        </div>
      )}

      <LaciPanduan terbuka={ubah !== null} awal={ubah} onTutup={() => setUbah(null)} onSimpan={simpan} onInfo={tampilkanTos} />
      <Dialog
        terbuka={hapusId !== null}
        onTutup={() => setHapusId(null)}
        judul="Hapus panduan?"
        kaki={<><Tombol varian="secondary" onClick={() => setHapusId(null)}>Batal</Tombol><Tombol varian="danger" onClick={() => { setDaftar((d) => d.filter((x) => x.id !== hapusId)); setHapusId(null); tampilkanTos("Panduan dihapus."); }}>Hapus panduan</Tombol></>}
      >
        <p>{`${daftar.find((x) => x.id === hapusId)?.judul ?? "Panduan ini"} hilang dari Saya → Panduan, bersama berkasnya.`}</p>
      </Dialog>
      {tos}
    </HalamanKelola>
  );
}
