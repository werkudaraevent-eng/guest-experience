"use client";

import { useRef, useState } from "react";
import { cariOrang } from "../../../data/orang";
import type { FotograferAdmin } from "../../../data/peran";
import { teks } from "../../../theme/Tema";
import { Chip, Tombol, TombolTautan, type NadaChip } from "../../../ui/dasar";
import type { PropsLayar } from "../../tipe";
import { admin, app } from "../../rute";
import { Dialog, HalamanKelola, IkonAksi, KartuAdmin, Laci, simpanTiruan, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { FOTOGRAFER_AWAL, FOTOGRAFER_TEKS as T } from "./data-lokal";
import { KosongAdmin, LabelKecil, MedanTeks, Pemberitahuan, TombolBahaya, gayaLokal as l } from "./Lokal";
import f from "./fotografer.module.css";

const gabung = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");

/** Fotografer di layar: data admin ditambah nama tampil (fotografer baru belum ada di orang.ts). */
export type BarisFotografer = FotograferAdmin & { id: string; nama: string; token: string };

const NADA_STATUS: Record<FotograferAdmin["status"], NadaChip> = { Aktif: "sukses", Kedaluwarsa: "peringatan", Dicabut: "netral" };

/** Token tautan tiruan dari nama: tetap sama untuk nama yang sama, supaya uji stabil. */
function buatToken(nama: string, ke: number): string {
  const huruf = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  let h = 2166136261 + ke;
  let hasil = "fg_";
  for (let i = 0; i < 40; i++) {
    h = Math.imul(h ^ (nama.charCodeAt(i % Math.max(1, nama.length)) || 7) ^ i, 16777619) >>> 0;
    hasil += huruf[h % huruf.length];
  }
  return hasil;
}

function awal(): BarisFotografer[] {
  return FOTOGRAFER_AWAL.map((x) => ({ ...x, id: x.orang, nama: cariOrang(x.orang).nama, token: x.orang === "rizky" ? T.tokenRizky : buatToken(x.orang, 0) }));
}

type Isian = { nama: string; studio: string; berlaku: string };
const ISIAN_KOSONG: Isian = { nama: "", studio: "", berlaku: "" };
const ISIAN_CONTOH: Isian = { nama: "Rizky Pratama", studio: "Lensa Kota", berlaku: "8 Jan 2027, 23.59" };

type Laci =
  | { jenis: "tambah"; isian: Isian }
  | { jenis: "ubah"; id: string; isian: Isian }
  | { jenis: "tautan"; id: string; baru: boolean }
  | null;

/**
 * Admin · Fotografer · Daftar (56427). Keadaan: `tambah` (laci 56573), `tautan` (laci tautan unggah 56756),
 * `cabut` (dialog 57148), `kosong` (57304), `gagal-simpan` (simpan pertama gagal).
 */
export function Fotografer(_: PropsLayar) {
  const keadaan = useKeadaanDemo();
  const [daftar, setDaftar] = useState<BarisFotografer[]>(awal);
  const [laci, setLaci] = useState<Laci>(null);
  const [cabut, setCabut] = useState<string | null>(null);
  const [galat, setGalat] = useState<string>();
  const [memuat, setMemuat] = useState(false);
  const [tos, tampilkanTos] = useTos();
  const gagalPertama = useRef(true);

  const [keadaanLalu, setKeadaanLalu] = useState<string | null>(null);
  if (keadaan !== keadaanLalu) {
    setKeadaanLalu(keadaan);
    if (keadaan === "kosong") setDaftar([]);
    else if (keadaan === "tambah") setLaci({ jenis: "tambah", isian: ISIAN_CONTOH });
    else if (keadaan === "tautan") setLaci({ jenis: "tautan", id: "rizky", baru: true });
    else if (keadaan === "cabut") setCabut("rizky");
  }

  const tutup = () => { setLaci(null); setGalat(undefined); };
  const cari = (id: string) => daftar.find((x) => x.id === id);

  function ubahIsian(isian: Isian) {
    if (laci && (laci.jenis === "tambah" || laci.jenis === "ubah")) setLaci({ ...laci, isian });
    setGalat(undefined);
  }

  async function simpanLaci() {
    if (!laci || laci.jenis === "tautan") return;
    const isian = laci.isian;
    if (!isian.nama.trim()) { setGalat("Isi nama fotografer."); return; }
    setMemuat(true);
    try {
      await simpanTiruan(keadaan === "gagal-simpan" && gagalPertama.current);
    } catch {
      gagalPertama.current = false;
      setMemuat(false);
      tampilkanTos("Belum tersimpan. Coba lagi.", true);
      return;
    }
    setMemuat(false);
    const studio = isian.studio.trim() || "Tanpa nama studio";
    const berlaku = isian.berlaku.trim() ? isian.berlaku.trim().split(",")[0] : "Tanpa batas waktu";
    if (laci.jenis === "ubah") {
      setDaftar((d) => d.map((x) => (x.id === laci.id ? { ...x, nama: isian.nama.trim(), studio, berlaku } : x)));
      setLaci(null);
      tampilkanTos("Perubahan disimpan.");
      return;
    }
    const nama = isian.nama.trim();
    const ada = daftar.find((x) => x.nama.toLowerCase() === nama.toLowerCase());
    const id = ada ? ada.id : `baru-${daftar.length + 1}`;
    const token = ada?.token ?? buatToken(nama, daftar.length + 1);
    const baris: BarisFotografer = {
      id, orang: id, nama, studio, status: "Aktif", foto: ada?.foto ?? 0, albumJumlah: ada?.albumJumlah ?? 0, album: ada?.album ?? [],
      disembunyikan: ada?.disembunyikan, berlaku, unggahanTerakhir: ada?.unggahanTerakhir ?? "Belum ada",
      tautan: `Berakhir ${token.slice(3, 7)} · dibuat 19 Des 2026`, token,
    };
    setDaftar((d) => (ada ? d.map((x) => (x.id === id ? baris : x)) : [...d, baris]));
    setLaci({ jenis: "tautan", id, baru: true });
  }

  function tautanBaru(id: string) {
    setDaftar((d) => d.map((x) => {
      if (x.id !== id) return x;
      const token = buatToken(x.nama, Date.now() % 997);
      return { ...x, token, status: "Aktif", tautan: `Berakhir ${token.slice(3, 7)} · dibuat 19 Des 2026` };
    }));
    setLaci({ jenis: "tautan", id, baru: false });
  }

  function konfirmasiCabut() {
    const x = cabut ? cari(cabut) : undefined;
    if (!x) return;
    setDaftar((d) => d.map((y) => (y.id === x.id ? { ...y, status: "Dicabut" } : y)));
    setCabut(null);
    tampilkanTos(`Tautan ${x.nama} dicabut.`);
  }

  const tambahBaru = () => { setGalat(undefined); setLaci({ jenis: "tambah", isian: ISIAN_KOSONG }); };
  const pemegang = laci?.jenis === "tautan" ? cari(laci.id) : undefined;
  const dicabut = cabut ? cari(cabut) : undefined;

  return (
    <HalamanKelola
      remah={["WAM", "Untuk peserta", "Fotografer"]}
      judul="Fotografer"
      keterangan={T.keterangan}
      aksi={<Tombol onClick={tambahBaru}>Tambah fotografer</Tombol>}
    >
      {daftar.length === 0 ? (
        <KartuAdmin>
          <KosongAdmin ikon="camera" judul={T.kosongJudul} isi={T.kosongIsi} aksi={<Tombol onClick={tambahBaru}>Tambah fotografer</Tombol>} />
        </KartuAdmin>
      ) : (
        daftar.map((x) => (
          <KartuFotografer
            key={x.id} x={x}
            onUbah={() => { setGalat(undefined); setLaci({ jenis: "ubah", id: x.id, isian: { nama: x.nama, studio: x.studio === "Tanpa nama studio" ? "" : x.studio, berlaku: x.berlaku === "Tanpa batas waktu" ? "" : x.berlaku } }); }}
            onTautanBaru={() => tautanBaru(x.id)}
            onCabut={() => setCabut(x.id)}
            onHapus={() => { setDaftar((d) => d.filter((y) => y.id !== x.id)); tampilkanTos(`${x.nama} dihapus.`); }}
          />
        ))
      )}

      <Laci
        terbuka={laci?.jenis === "tambah" || laci?.jenis === "ubah"}
        onTutup={tutup}
        judul={laci?.jenis === "ubah" ? "Ubah fotografer" : "Tambah fotografer"}
        keterangan={laci?.jenis === "tambah" ? T.tambahKeterangan : undefined}
        kaki={
          <>
            <Tombol varian="secondary" onClick={tutup}>Batal</Tombol>
            <Tombol memuat={memuat} onClick={simpanLaci}>{laci?.jenis === "ubah" ? "Simpan" : "Simpan dan buat tautan"}</Tombol>
          </>
        }
      >
        {laci && laci.jenis !== "tautan" ? (
          <>
            <MedanTeks label="Nama fotografer" batas={80} value={laci.isian.nama} onUbah={(v) => ubahIsian({ ...laci.isian, nama: v })} galat={galat} />
            <MedanTeks label="Studio atau nama usaha (boleh kosong)" batas={80} value={laci.isian.studio} onUbah={(v) => ubahIsian({ ...laci.isian, studio: v })} />
            <MedanTeks label="Tautan berlaku sampai (WIB)" ikon="calendar-blank" value={laci.isian.berlaku} onUbah={(v) => ubahIsian({ ...laci.isian, berlaku: v })} placeholder="8 Jan 2027, 23.59" bantuan={T.bantuBerlaku} />
          </>
        ) : null}
      </Laci>

      <Laci
        terbuka={laci?.jenis === "tautan" && !!pemegang}
        onTutup={tutup}
        judul={laci?.jenis === "tautan" && !laci.baru ? "Tautan baru" : "Fotografer ditambahkan"}
        keterangan={pemegang ? `Tautan unggah untuk ${pemegang.nama}` : undefined}
        kaki={<Tombol onClick={tutup}>Sudah saya salin</Tombol>}
      >
        {pemegang ? <IsiTautan x={pemegang} onSalin={() => tampilkanTos("Tautan disalin.")} /> : null}
      </Laci>

      <Dialog
        terbuka={!!dicabut}
        onTutup={() => setCabut(null)}
        judul={dicabut ? `Cabut tautan ${dicabut.nama}?` : ""}
        kaki={
          <>
            <Tombol varian="secondary" onClick={() => setCabut(null)}>Batal</Tombol>
            <Tombol varian="danger" onClick={konfirmasiCabut}>Cabut tautan</Tombol>
          </>
        }
      >
        {T.cabutIsi}
      </Dialog>
      {tos}
    </HalamanKelola>
  );
}

function KartuFotografer({ x, onUbah, onTautanBaru, onCabut, onHapus }: { x: BarisFotografer; onUbah: () => void; onTautanBaru: () => void; onCabut: () => void; onHapus: () => void }) {
  return (
    <KartuAdmin aria-label={x.nama} className={f.kartu}>
      <div className={f.kepala}>
        <div className={f.kepalaTeks}>
          <h2 className={teks.heading2}>{x.nama}</h2>
          <p className={gabung(teks.bodyS, l.redup)}>{x.studio}</p>
        </div>
        <IkonAksi ikon="pencil-simple" label={`Ubah ${x.nama}`} onClick={onUbah} />
      </div>
      <div className={f.chip}>
        <Chip nada={NADA_STATUS[x.status]}>{x.status}</Chip>
        <Chip nada="primary">{x.foto} foto</Chip>
        {x.disembunyikan ? <Chip nada="peringatan">{x.disembunyikan} disembunyikan</Chip> : null}
        <Chip>{x.albumJumlah} album</Chip>
      </div>
      <dl className={f.info}>
        <div><LabelKecil as="dt">Tautan</LabelKecil><dd className={teks.bodyS}>{x.tautan}</dd></div>
        <div><LabelKecil as="dt">Berlaku sampai</LabelKecil><dd className={teks.bodyS}>{x.berlaku}</dd></div>
        <div><LabelKecil as="dt">Unggahan terakhir</LabelKecil><dd className={teks.bodyS}>{x.unggahanTerakhir}</dd></div>
      </dl>
      {x.album.length ? (
        <ul className={f.chip} aria-label="Album">
          {x.album.map((a) => <li key={a.judul}><Chip>{`${a.judul} (${a.jumlah})`}</Chip></li>)}
        </ul>
      ) : null}
      <div className={f.aksi}>
        <TombolTautan href={admin(`fotografer/${x.id}`)}>Kelola foto</TombolTautan>
        <Tombol varian="secondary" onClick={onTautanBaru}>Tautan baru</Tombol>
        {x.status === "Dicabut" ? (
          <TombolBahaya onClick={onHapus} aria-label={`Hapus ${x.nama}`}>Hapus</TombolBahaya>
        ) : (
          <Tombol varian="secondary" onClick={onCabut}>Cabut tautan</Tombol>
        )}
      </div>
    </KartuAdmin>
  );
}

/**
 * Portal fotografer terdaftar di registri peran (layar/peran/bod-foto/registri.tsx) dengan pola "" dan peran
 * fotografer (55872 Portal, masuk lewat tautan). Peran dipasang lewat URL seperti tautan di indeks.
 */
const PORTAL_FOTOGRAFER = `${app("")}?${new URLSearchParams({ peran: "fotografer", hari: "hari-1" })}`;

function IsiTautan({ x, onSalin }: { x: BarisFotografer; onSalin: () => void }) {
  const url = `${T.tautanDasar}${x.token}`;
  async function salin() {
    try { await navigator.clipboard?.writeText(url); } catch { /* papan klip tidak tersedia: tetap beri tahu admin */ }
    onSalin();
  }
  return (
    <>
      <Pemberitahuan jenis="peringatan">{T.tautanPeringatan(x.nama)}</Pemberitahuan>
      <div className={f.medan}>
        <p className={f.medanLabel} id="label-tautan">Tautan unggah</p>
        <p className={f.tautan} aria-labelledby="label-tautan">{url}</p>
      </div>
      <div className={f.aksi}>
        <Tombol varian="secondary" onClick={salin}>Salin tautan</Tombol>
        <TombolTautan varian="quiet" href={PORTAL_FOTOGRAFER}>Buka halamannya</TombolTautan>
      </div>
      <p className={gabung(teks.bodyS, l.redup)}>{T.tautanCatatan(x.nama)}</p>
    </>
  );
}
