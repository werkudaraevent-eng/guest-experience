"use client";

import { useMemo, useState } from "react";
import { KELOMPOK, type KategoriBingo } from "../../../data";
import { teks } from "../../../theme/Tema";
import { Input, Tombol, TombolTautan } from "../../../ui/dasar";
import { admin } from "../../rute";
import type { PropsLayar } from "../../tipe";
import {
  Dialog, HalamanKelola, IkonAksi, KartuAdmin, KepalaKartu, Laci, Pilihan, TAB_MODUL_ACARA, gayaAdmin, simpanTiruan, useKeadaanDemo, useTos,
} from "../bersama/Kerangka";
import { AreaTeks, BannerLokal, ChipPilihan, KartuKosong, StatusIkon } from "./BersamaLokal";
import {
  JAM_BINGO, MISI_BINGO_AWAL, PAPAN_AWAL, PAPAN_BELUM_SEIMBANG, PESAN_BELUM_SEIMBANG, POIN_KATEGORI, SOROT_BELUM_SEIMBANG, URUTAN_KATEGORI,
  papanSeimbang, type MisiAdmin,
} from "./data-lokal";
import s from "./night-bingo.module.css";

/*
 * Admin Night Bingo (34b): 95425 Daftar, 95803 Ubah misi, 115121 Misi baru, 96315 Papan belum seimbang,
 * 96697 Hapus misi, 97085 Kosong. Semua perubahan hanya di memori.
 */

const gabung = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");
export const POLA_BINGO = "modul-acara/night-bingo";
const KETERANGAN = "16 misi di Batu Night Spectacular, Hari 2 malam, 90 menit. Poin mengikuti kategori misi.";
const BANTU_POIN = "Mengikuti kategori: Rides 150, Arcade 125, Landmark 100, Chill 75.";
const KELAS_GARIS: Record<KategoriBingo, string> = { Rides: s.gRides, Landmark: s.gLandmark, Arcade: s.gArcade, Chill: s.gChill };

type LaciBuka = { mode: "ubah"; id: string } | { mode: "baru" } | null;

export function NightBingo(_: PropsLayar) {
  const keadaan = useKeadaanDemo();
  const [tos, tampilkanTos] = useTos();
  const [misi, setMisi] = useState<MisiAdmin[]>(MISI_BINGO_AWAL);
  const [papan, setPapan] = useState<(string | null)[]>(PAPAN_AWAL);
  const [kelompok, setKelompok] = useState("paralayang");
  const [jam, setJam] = useState(JAM_BINGO);
  const [simpanJam, setSimpanJam] = useState(false);
  const [laci, setLaci] = useState<LaciBuka>(null);
  const [hapus, setHapus] = useState<string | null>(null);
  const [pilihKotak, setPilihKotak] = useState<number | null>(null);

  const [keadaanLalu, setKeadaanLalu] = useState<string | null>(null);
  if (keadaan !== keadaanLalu) {
    setKeadaanLalu(keadaan);
    if (keadaan === "ubah") setLaci({ mode: "ubah", id: "candid-duo" });
    else if (keadaan === "baru") setLaci({ mode: "baru" });
    else if (keadaan === "hapus") setHapus("team-power-up");
    else if (keadaan === "belum-seimbang") setPapan(PAPAN_BELUM_SEIMBANG);
    else if (keadaan === "kosong") { setMisi([]); setPapan(Array(16).fill(null)); }
  }

  const cari = (id: string) => misi.find((m) => m.id === id);
  const seimbang = papanSeimbang(papan, (id) => cari(id)?.kategori);
  const polaDesain = papan.every((id, i) => id === PAPAN_BELUM_SEIMBANG[i]);
  const urut = useMemo(
    () => [...misi].sort((a, b) => URUTAN_KATEGORI.indexOf(a.kategori) - URUTAN_KATEGORI.indexOf(b.kategori) || posisi(papan, a.id) - posisi(papan, b.id)),
    [misi, papan],
  );
  const namaKelompok = KELOMPOK.find((k) => k.id === kelompok)?.nama ?? "";

  const ketukKotak = (i: number) => {
    if (pilihKotak === null) { setPilihKotak(i); return; }
    if (pilihKotak !== i) {
      setPapan((p) => { const baru = [...p]; [baru[pilihKotak], baru[i]] = [baru[i], baru[pilihKotak]]; return baru; });
    }
    setPilihKotak(null);
  };

  const simpanMisi = (data: MisiAdmin) => {
    if (laci?.mode === "ubah") {
      setMisi((d) => d.map((m) => (m.id === data.id ? data : m)));
      tampilkanTos("Misi tersimpan");
    } else {
      setMisi((d) => [...d, data]);
      setPapan((p) => { const i = p.indexOf(null); if (i < 0) return p; const baru = [...p]; baru[i] = data.id; return baru; });
      tampilkanTos("Misi ditambahkan");
    }
    setLaci(null);
  };

  const konfirmasiHapus = () => {
    if (!hapus) return;
    setMisi((d) => d.filter((m) => m.id !== hapus));
    setPapan((p) => p.map((id) => (id === hapus ? null : id)));
    setHapus(null);
    tampilkanTos("Misi dihapus");
  };

  const simpanJamMain = async () => {
    setSimpanJam(true);
    await simpanTiruan();
    setSimpanJam(false);
    tampilkanTos("Jam tersimpan");
  };

  const misiHapus = hapus ? cari(hapus) : undefined;
  const misiUbah = laci?.mode === "ubah" ? cari(laci.id) : undefined;

  return (
    <HalamanKelola
      remah={["WAM", "Untuk peserta", "Modul acara", "Night Bingo"]}
      judul="Night Bingo"
      keterangan={KETERANGAN}
      aksi={
        <>
          <TombolTautan varian="secondary" href={admin(`${POLA_BINGO}/pengaturan-ai`)}>Pengaturan AI</TombolTautan>
          <Tombol onClick={() => setLaci({ mode: "baru" })}>Misi baru</Tombol>
        </>
      }
      tab={TAB_MODUL_ACARA}
    >
      <KartuAdmin className={s.kartuJam}>
        <div className={s.barisJam}>
          <Input label="Jam main" value={jam.jamMain} onChange={(e) => setJam({ ...jam, jamMain: e.target.value })} />
          <Input label="Batas kirim foto" value={jam.batasKirim} onChange={(e) => setJam({ ...jam, batasKirim: e.target.value })} />
          <Tombol varian="secondary" memuat={simpanJam} onClick={simpanJamMain}>Simpan jam</Tombol>
        </div>
      </KartuAdmin>

      {misi.length === 0 ? (
        <KartuKosong ikon="target" judul="Belum ada misi" isi="Night Bingo butuh 16 misi: 4 Rides, 4 Landmark, 4 Arcade, 4 Chill. Papan disusun sesudah semuanya terisi." />
      ) : (
        <div className={s.duaKartu}>
          <KartuAdmin className={s.kartuPapan}>
            <div className={s.kepalaPapan}>
              <div className={s.kepalaTeks}>
                <h2 className={teks.heading2}>Papan Kelompok {namaKelompok}</h2>
                <p className={gabung(teks.bodyS, s.redup)}>Tiap baris, kolom, dan diagonal berisi satu Rides, Landmark, Arcade, dan Chill.</p>
              </div>
              {seimbang ? <StatusIkon nada="sukses" ikon="check-circle">Papan seimbang</StatusIkon> : <StatusIkon nada="bahaya" ikon="warning-circle">Belum seimbang</StatusIkon>}
            </div>
            <Pilihan label="Kelompok" value={kelompok} onChange={(e) => setKelompok(e.target.value)} pilihan={KELOMPOK.map((k) => ({ nilai: k.id, label: k.nama }))} />
            {!seimbang && polaDesain ? <BannerLokal jenis="peringatan">{PESAN_BELUM_SEIMBANG}</BannerLokal> : null}
            <div className={s.papan} role="grid" aria-label={`Papan Kelompok ${namaKelompok}`}>
              {[0, 1, 2, 3].map((b) => (
                <div key={b} className={s.barisPapan} role="row">
                  {[0, 1, 2, 3].map((k) => {
                    const i = b * 4 + k;
                    const m = papan[i] ? cari(papan[i]!) : undefined;
                    const sorot = !seimbang && polaDesain && m && SOROT_BELUM_SEIMBANG.includes(m.id);
                    return (
                      <div key={k} role="gridcell" className={s.sel}>
                        <button
                          type="button"
                          className={gabung(s.kotak, sorot && s.kotakSorot, !m && s.kotakKosong, pilihKotak === i && s.kotakPilih)}
                          aria-pressed={pilihKotak === i}
                          aria-label={m ? `${m.judul}, ${m.kategori} ${m.poin}. Ketuk dua kotak untuk menukar` : `Kotak kosong baris ${b + 1} kolom ${k + 1}`}
                          onClick={() => ketukKotak(i)}
                        >
                          {m ? (
                            <>
                              <span className={gabung(s.garisKategori, KELAS_GARIS[m.kategori])} aria-hidden />
                              <span className={s.kotakJudul}>{m.judul}</span>
                              <span className={s.kotakKategori}>{m.kategori} {m.poin}</span>
                            </>
                          ) : null}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </KartuAdmin>

          <KartuAdmin className={s.kartuMisi}>
            <KepalaKartu judul={`${misi.length} misi`} keterangan="Poin mengikuti kategori" />
            <div className={gayaAdmin.tabelWadah}>
              <table className={gabung(gayaAdmin.tabel, s.tabel)}>
                <thead>
                  <tr><th>Misi</th><th>Kategori</th><th>Poin</th><th>Aksi</th></tr>
                </thead>
                <tbody>
                  {urut.map((m) => (
                    <tr key={m.id}>
                      <td>{m.judul}</td>
                      <td>{m.kategori}</td>
                      <td>{m.poin}</td>
                      <td>
                        <div className={s.aksi}>
                          <IkonAksi ikon="pencil-simple" label={`Ubah ${m.judul}`} onClick={() => setLaci({ mode: "ubah", id: m.id })} />
                          <IkonAksi ikon="trash" label={`Hapus ${m.judul}`} onClick={() => setHapus(m.id)} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </KartuAdmin>
        </div>
      )}

      {laci ? (
        <LaciMisi key={laci.mode === "ubah" ? laci.id : "baru"} awal={misiUbah} onTutup={() => setLaci(null)} onSimpan={simpanMisi} />
      ) : null}

      <Dialog
        terbuka={Boolean(misiHapus)}
        onTutup={() => setHapus(null)}
        judul="Hapus misi?"
        kaki={
          <>
            <Tombol varian="secondary" onClick={() => setHapus(null)}>Batal</Tombol>
            <Tombol varian="danger" onClick={konfirmasiHapus}>Hapus misi</Tombol>
          </>
        }
      >
        {misiHapus ? `${misiHapus.judul} keluar dari papan semua kelompok. Papan belum seimbang sampai ada misi ${misiHapus.kategori} pengganti.` : null}
      </Dialog>
      {tos}
    </HalamanKelola>
  );
}

function posisi(papan: (string | null)[], id: string) {
  const i = papan.indexOf(id);
  return i < 0 ? 99 : i;
}

/** Laci Ubah misi (95803) atau Misi baru (115121). */
function LaciMisi({ awal, onTutup, onSimpan }: { awal?: MisiAdmin; onTutup: () => void; onSimpan: (m: MisiAdmin) => void }) {
  const baru = !awal;
  const [judul, setJudul] = useState(awal?.judul ?? "");
  const [deskripsi, setDeskripsi] = useState(awal?.deskripsi ?? "");
  const [kategori, setKategori] = useState<KategoriBingo>(awal?.kategori ?? "Chill");
  const [poin, setPoin] = useState(String(awal?.poin ?? POIN_KATEGORI.Chill));
  const [syarat, setSyarat] = useState(awal?.syaratAi ?? "");
  const [galat, setGalat] = useState("");
  const [memuat, setMemuat] = useState(false);

  const simpan = async () => {
    if (!judul.trim()) { setGalat("Tulis nama misi"); return; }
    setMemuat(true);
    await simpanTiruan();
    setMemuat(false);
    onSimpan({
      id: awal?.id ?? `misi-${Date.now()}`,
      judul: judul.trim(), deskripsi, kategori, poin: Number(poin) || POIN_KATEGORI[kategori], syaratAi: syarat,
    });
  };

  return (
    <Laci
      terbuka
      onTutup={onTutup}
      judul={baru ? "Misi baru" : "Ubah misi"}
      keterangan={baru ? "Papan butuh 4 misi tiap kategori" : `${awal?.judul} · ${awal?.kategori}`}
      kaki={
        <>
          <Tombol varian="secondary" onClick={onTutup}>Batal</Tombol>
          <Tombol memuat={memuat} onClick={simpan}>{baru ? "Tambah misi" : "Simpan misi"}</Tombol>
        </>
      }
    >
      <Input label="Judul misi" value={judul} placeholder="Tulis nama misi" galat={galat || undefined} onChange={(e) => { setJudul(e.target.value); setGalat(""); }} />
      <AreaTeks label="Deskripsi" nilai={deskripsi} onUbah={setDeskripsi} placeholder="Apa yang dilakukan tim dan yang terlihat di foto" baris={baru ? 1 : 2} />
      <ChipPilihan
        label="Kategori"
        pilihan={URUTAN_KATEGORI.map((k) => ({ nilai: k, label: k }))}
        nilai={kategori}
        onPilih={(k) => { setKategori(k); setPoin(String(POIN_KATEGORI[k])); }}
      />
      <Input label="Poin" inputMode="numeric" value={poin} bantuan={BANTU_POIN} onChange={(e) => setPoin(e.target.value)} />
      <Input label="Syarat untuk AI" value={syarat} placeholder="Yang wajib terlihat di foto" onChange={(e) => setSyarat(e.target.value)} />
    </Laci>
  );
}
