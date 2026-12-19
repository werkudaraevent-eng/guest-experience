"use client";

import { useState } from "react";
import type { TingkatWahana } from "../../../data";
import { Input, Switch, Tombol } from "../../../ui/dasar";
import type { PropsLayar } from "../../tipe";
import {
  Dialog, HalamanKelola, IkonAksi, KartuAdmin, KepalaKartu, Laci, TAB_MODUL_ACARA, gayaAdmin, simpanTiruan, useKeadaanDemo, useTos,
} from "../bersama/Kerangka";
import { BannerLokal, BarisSaklar, ChipPilihan, KartuKosong } from "./BersamaLokal";
import { JAM_WAHANA, POIN_TINGKAT, URUTAN_TINGKAT, WAHANA_AWAL, type WahanaAdmin } from "./data-lokal";
import s from "./wahana.module.css";

/*
 * Admin Wahana Jatim Park 1 (34b): 97177 Daftar, 97520 Ubah wahana, 116006 Gagal simpan wahana,
 * 115637 Tambah wahana, 98008 Hapus wahana, 98361 Kosong. CRUD di memori.
 */

const gabung = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");
const CATATAN_DRAF = "3 slot per wahana untuk tiap kelompok masih DRAF, menunggu persetujuan pemilik.";
const CATATAN_SUMBER = "Nama, tingkat, dan syarat naik dari jtp.id/jatimpark1/atraksi-jawa-timur-park-1 (dicek 18 Des 2026).";

type LaciBuka = { mode: "ubah"; id: string } | { mode: "baru" } | null;

export function Wahana(_: PropsLayar) {
  const keadaan = useKeadaanDemo();
  const [tos, tampilkanTos] = useTos();
  const [daftar, setDaftar] = useState<WahanaAdmin[]>(WAHANA_AWAL);
  const [jam, setJam] = useState(JAM_WAHANA);
  const [simpanJam, setSimpanJam] = useState(false);
  const [laci, setLaci] = useState<LaciBuka>(null);
  const [hapus, setHapus] = useState<string | null>(null);

  const [keadaanLalu, setKeadaanLalu] = useState<string | null>(null);
  if (keadaan !== keadaanLalu) {
    setKeadaanLalu(keadaan);
    if (keadaan === "ubah" || keadaan === "gagal-simpan") setLaci({ mode: "ubah", id: "flying-tornado" });
    else if (keadaan === "baru") setLaci({ mode: "baru" });
    else if (keadaan === "hapus") setHapus("flying-tornado");
    else if (keadaan === "kosong") setDaftar([]);
  }

  const utama = daftar.filter((w) => !w.cadangan);
  const cadangan = daftar.filter((w) => w.cadangan);
  const wahanaHapus = daftar.find((w) => w.id === hapus);
  const wahanaUbah = laci?.mode === "ubah" ? daftar.find((w) => w.id === laci.id) : undefined;

  const simpanWahana = (w: WahanaAdmin) => {
    if (laci?.mode === "ubah") { setDaftar((d) => d.map((x) => (x.id === w.id ? w : x))); tampilkanTos("Wahana tersimpan"); }
    else { setDaftar((d) => [...d, w]); tampilkanTos("Wahana ditambahkan"); }
    setLaci(null);
  };

  const simpanPengaturan = async () => {
    setSimpanJam(true);
    await simpanTiruan();
    setSimpanJam(false);
    tampilkanTos("Jam dan slot tersimpan");
  };

  const tabel = (isi: WahanaAdmin[]) => (
    <div className={gayaAdmin.tabelWadah}>
      <table className={gabung(gayaAdmin.tabel, s.tabel)}>
        <thead>
          <tr><th>Wahana</th><th>Tier</th><th>Poin</th><th>Slot per kelompok</th><th>Syarat naik</th><th>Aksi</th></tr>
        </thead>
        <tbody>
          {isi.map((w) => (
            <tr key={w.id}>
              <td>{w.nama}</td>
              <td>{w.tingkat}</td>
              <td>{w.poin}</td>
              <td>{w.slot}</td>
              <td>{w.syaratNaik}</td>
              <td>
                <div className={s.aksi}>
                  <IkonAksi ikon="pencil-simple" label={`Ubah ${w.nama}`} onClick={() => setLaci({ mode: "ubah", id: w.id })} />
                  <IkonAksi ikon="trash" label={`Hapus ${w.nama}`} onClick={() => setHapus(w.id)} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <HalamanKelola
      remah={["WAM", "Untuk peserta", "Modul acara", "Wahana Jatim Park 1"]}
      judul="Wahana Jatim Park 1"
      keterangan="Daftar wahana, poin per tier, dan slot tiap kelompok."
      aksi={<Tombol onClick={() => setLaci({ mode: "baru" })}>Wahana baru</Tombol>}
      tab={TAB_MODUL_ACARA}
    >
      <KartuAdmin className={s.kartuJam}>
        <div className={s.barisJam}>
          <Input label="Jam buka" value={jam.jamBuka} onChange={(e) => setJam({ ...jam, jamBuka: e.target.value })} />
          <Input label="Tinjauan foto sampai" value={jam.tinjauan} onChange={(e) => setJam({ ...jam, tinjauan: e.target.value })} />
          <Input label="Slot per wahana (DRAF)" value={jam.slot} onChange={(e) => setJam({ ...jam, slot: e.target.value })} />
          <Tombol varian="secondary" memuat={simpanJam} onClick={simpanPengaturan}>Simpan</Tombol>
        </div>
      </KartuAdmin>

      {daftar.length === 0 ? (
        <KartuKosong ikon="map-pin" judul="Belum ada wahana" isi="Tambah wahana Jatim Park 1 beserta tier, poin, dan slotnya." />
      ) : (
        <>
          <KartuAdmin className={s.kartuTabel}>
            <KepalaKartu judul={`${utama.length} wahana utama`} keterangan="3 slot per wahana untuk tiap kelompok (DRAF), 6 kelompok. Syarat naik dari jtp.id." />
            {utama.length ? tabel(utama) : null}
          </KartuAdmin>
          <KartuAdmin className={s.kartuTabel}>
            <KepalaKartu judul={`${cadangan.length} wahana cadangan`} keterangan="Dipakai bila wahana utama tutup." />
            {cadangan.length ? tabel(cadangan) : null}
          </KartuAdmin>
        </>
      )}

      {laci ? (
        <LaciWahana
          key={laci.mode === "ubah" ? laci.id : "baru"}
          awal={wahanaUbah}
          gagalAwal={keadaan === "gagal-simpan"}
          onTutup={() => setLaci(null)}
          onSimpan={simpanWahana}
        />
      ) : null}

      <Dialog
        terbuka={Boolean(wahanaHapus)}
        onTutup={() => setHapus(null)}
        judul="Hapus wahana?"
        kaki={
          <>
            <Tombol varian="secondary" onClick={() => setHapus(null)}>Batal</Tombol>
            <Tombol
              varian="danger"
              onClick={() => { setDaftar((d) => d.filter((w) => w.id !== hapus)); setHapus(null); tampilkanTos("Wahana dihapus"); }}
            >
              Hapus wahana
            </Tombol>
          </>
        }
      >
        {wahanaHapus ? `${wahanaHapus.nama} keluar dari daftar. Slot kelompok yang sudah memilihnya ikut batal.` : null}
      </Dialog>
      {tos}
    </HalamanKelola>
  );
}

/** Laci Ubah wahana (97520, gagal simpan 116006) atau Wahana baru (115637). */
function LaciWahana({ awal, gagalAwal, onTutup, onSimpan }: { awal?: WahanaAdmin; gagalAwal: boolean; onTutup: () => void; onSimpan: (w: WahanaAdmin) => void }) {
  const baru = !awal;
  const [nama, setNama] = useState(awal?.nama ?? "");
  const [tingkat, setTingkat] = useState<TingkatWahana>(awal?.tingkat ?? "Ekstrem");
  const [poin, setPoin] = useState(awal ? String(awal.poin) : "");
  const [deskripsi, setDeskripsi] = useState(awal?.deskripsi ?? "");
  const [syaratFoto, setSyaratFoto] = useState(awal?.syaratFoto ?? "");
  const [slot, setSlot] = useState(String(awal?.slot ?? 3));
  const [syaratNaik, setSyaratNaik] = useState(awal?.syaratNaik ?? "Belum ada");
  const [cadangan, setCadangan] = useState(awal?.cadangan ?? false);
  const [galatNama, setGalatNama] = useState("");
  const [gagal, setGagal] = useState(gagalAwal);
  /** Keadaan gagal-simpan: simpan pertama gagal seperti desain, Coba lagi berhasil. */
  const [akanGagal, setAkanGagal] = useState(gagalAwal);
  const [memuat, setMemuat] = useState(false);

  const simpan = async (gagalKali: boolean = akanGagal) => {
    if (!nama.trim()) { setGalatNama("Tulis nama wahana"); return; }
    setMemuat(true);
    try {
      await simpanTiruan(gagalKali);
      onSimpan({
        id: awal?.id ?? `wahana-${Date.now()}`, nama: nama.trim(), tingkat, poin: Number(poin) || POIN_TINGKAT[tingkat], slot: Number(slot) || 3,
        syaratNaik: syaratNaik.trim() || "Belum ada", deskripsi, syaratFoto, cadangan,
      });
    } catch {
      setGagal(true);
      setAkanGagal(false);
    } finally {
      setMemuat(false);
    }
  };

  const cobaLagi = () => { setAkanGagal(false); setGagal(false); void simpan(false); };

  return (
    <Laci
      terbuka
      onTutup={onTutup}
      judul={baru ? "Wahana baru" : "Ubah wahana"}
      keterangan={baru ? "Isi sesuai daftar resmi jtp.id" : `${awal?.nama} · ${awal?.tingkat}`}
      kaki={
        <>
          <Tombol varian="secondary" onClick={onTutup}>Batal</Tombol>
          <Tombol memuat={memuat} onClick={() => simpan()}>{baru ? "Tambah wahana" : "Simpan wahana"}</Tombol>
        </>
      }
    >
      {gagal ? (
        <BannerLokal jenis="galat" aksi="Coba lagi" onAksi={cobaLagi}>Wahana belum tersimpan. Sambungan terputus saat menyimpan.</BannerLokal>
      ) : null}
      <Input label="Nama wahana" value={nama} placeholder="Tulis nama wahana" galat={galatNama || undefined} onChange={(e) => { setNama(e.target.value); setGalatNama(""); }} />
      <ChipPilihan
        label="Tier"
        pilihan={URUTAN_TINGKAT.map((t) => ({ nilai: t, label: t }))}
        nilai={tingkat}
        onPilih={(t) => { setTingkat(t); setPoin(String(POIN_TINGKAT[t])); }}
      />
      <Input label="Poin" inputMode="numeric" value={poin} placeholder="Misalnya 300" bantuan="Mengikuti tier: 100, 150, 220, 300." onChange={(e) => setPoin(e.target.value)} />
      <Input label="Deskripsi" value={deskripsi} placeholder="Tulis deskripsi singkat" onChange={(e) => setDeskripsi(e.target.value)} />
      <Input label="Syarat foto untuk AI" value={syaratFoto} placeholder="Tulis syarat foto" onChange={(e) => setSyaratFoto(e.target.value)} />
      <Input label="Slot per kelompok (DRAF)" inputMode="numeric" value={slot} onChange={(e) => setSlot(e.target.value)} />
      <Input label="Syarat naik" value={syaratNaik} onChange={(e) => setSyaratNaik(e.target.value)} />
      <p className={s.catatan}>{CATATAN_DRAF}</p>
      <p className={s.catatan}>{CATATAN_SUMBER}</p>
      <BarisSaklar judul="Cadangan" keterangan="Dipakai bila wahana utama tutup.">
        <Switch nyala={cadangan} onUbah={setCadangan} label="Cadangan" />
      </BarisSaklar>
    </Laci>
  );
}
