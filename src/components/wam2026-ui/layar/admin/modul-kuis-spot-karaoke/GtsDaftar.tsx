"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { teks } from "../../../theme/Tema";
import { Chip, Input, TabSegmen, Tombol } from "../../../ui";
import { admin } from "../../rute";
import { Dialog, IkonAksi, KartuAdmin, KepalaKartu, Laci, MemuatBaris, MemuatKartu, TAB_MODUL_ACARA, gayaAdmin, simpanTiruan, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { LABEL_TINGKAT, SESI_GTS, type IdSesiGts, type SpotBank } from "./data-lokal";
import { BannerGalat, HalamanModul, KosongAdmin, KotakCari, KotakFoto, TautanTeks, TombolTeks } from "./KomponenLokal";
import { dataGtsAwal, dataGtsKosong, slotTerisi, terapkanDemoGts, tokoGts, useToko, type DataGts } from "./toko";
import g from "./gts.module.css";

/*
 * Admin Guess the Spot · Daftar (91827): sesi, bank foto. Ubah spot (92068), Gagal simpan (93744), Hapus diblok (93032),
 * Hapus spot (93283), Kosong (93534), Memuat (93636). Semua di memori.
 */

export const REMAH_GTS = ["WAM", "Untuk peserta", "Modul acara", "Guess the Spot"];
export const KET_GTS = "Bank foto spot dan 5 slot tiap sesi, 4 tingkat dan 1 bonus. Tiap foto punya empat pilihan jawaban, satu benar.";

type Saring = "semua" | "1" | "2";
const BATAS = 6;

/** Label kolom Slot: tingkat bila spot terpasang di slot sesinya, selain itu Cadangan. */
export function labelSlot(d: DataGts, sp: SpotBank): string {
  const t = d.slot[sp.sesi].findIndex((x) => x?.nama === sp.nama);
  return t < 0 ? "Cadangan" : LABEL_TINGKAT[t];
}

function ChipSesi({ d, sesi }: { d: DataGts; sesi: IdSesiGts }) {
  const n = slotTerisi(d, sesi);
  if (d.berjalan === sesi) return <Chip nada="peringatan" ikon="timer">Berjalan, sisa 42 menit</Chip>;
  if (n === 5) return <Chip nada="sukses" ikon="check-circle">Siap</Chip>;
  if (n === 0) return <Chip ikon="clock">Belum ada foto</Chip>;
  return <Chip nada="peringatan" ikon="clock">Belum siap</Chip>;
}

type Draf = { id: string | null; nama: string; pilihan: [string, string, string, string]; benar: 0 | 1 | 2 | 3; sesi: IdSesiGts; foto?: string };
const drafBaru = (): Draf => ({ id: null, nama: "", pilihan: ["", "", "", ""], benar: 0, sesi: 1 });

export function GtsDaftar() {
  const keadaan = useKeadaanDemo();
  const d = useToko(tokoGts);
  const [tos, tampilTos] = useTos();
  const [cari, setCari] = useState("");
  const [saring, setSaring] = useState<Saring>("semua");
  const [semua, setSemua] = useState(false);
  const [draf, setDraf] = useState<Draf | null>(null);
  const [gagal, setGagal] = useState(false);
  const [memuat, setMemuat] = useState(false);
  const [coba, setCoba] = useState(false);
  const [hapus, setHapus] = useState<SpotBank | null>(null);
  const [diblok, setDiblok] = useState<SpotBank | null>(null);
  const berkasRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (keadaan === "kosong") terapkanDemoGts("kosong", dataGtsKosong);
    else if (keadaan === "hapus-diblok") terapkanDemoGts("hapus-diblok", () => ({ ...dataGtsAwal(), berjalan: 1 }));
    else terapkanDemoGts(null, null);
    const awal = tokoGts.ambil();
    if (keadaan === "ubah" || keadaan === "gagal-simpan") {
      const sp = awal.bank.find((b) => b.id === "coban-rondo");
      if (sp) bukaUbah(sp);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- keadaan demo dari ?keadaan= baru ada sesudah mount (hidrasi); efek ini juga mengubah toko GTS lewat terapkanDemoGts
      if (keadaan === "gagal-simpan") setGagal(true);
    }
    if (keadaan === "hapus") setHapus(awal.bank.find((b) => b.id === "selecta") ?? null);
    if (keadaan === "hapus-diblok") setDiblok(tokoGts.ambil().bank.find((b) => b.id === "alun-alun") ?? null);
  }, [keadaan]);

  const total = d.bank.length + d.jumlahLain;
  const tersaring = useMemo(() => d.bank.filter((b) => (saring === "semua" || String(b.sesi) === saring) && b.nama.toLowerCase().includes(cari.trim().toLowerCase())), [d.bank, saring, cari]);
  const tampil = semua ? tersaring : tersaring.slice(0, BATAS);
  const adaSaring = saring !== "semua" || cari.trim() !== "";

  function bukaUbah(sp: SpotBank) {
    setDraf({ id: sp.id, nama: sp.nama, pilihan: [...sp.pilihan], benar: sp.benar, sesi: sp.sesi, foto: sp.foto });
    setGagal(false);
    setCoba(false);
  }

  const tutupLaci = () => { setDraf(null); setGagal(false); };

  const pilihanSah = draf ? draf.pilihan.every((p) => p.trim()) && new Set(draf.pilihan.map((p) => p.trim().toLowerCase())).size === 4 : false;

  const simpan = async () => {
    if (!draf) return;
    setCoba(true);
    if (!draf.nama.trim() || !pilihanSah) return;
    setMemuat(true);
    try {
      await simpanTiruan(keadaan === "gagal-simpan" && !gagal ? true : false, 600);
    } catch {
      setMemuat(false);
      setGagal(true);
      return;
    }
    const baru: SpotBank = { id: draf.id ?? `spot-${Date.now().toString(36)}`, nama: draf.nama.trim(), kota: "Batu", sesi: draf.sesi, pilihan: draf.pilihan.map((p) => p.trim()) as Draf["pilihan"], benar: draf.benar, foto: draf.foto };
    tokoGts.ubah((x) => ({ ...x, bank: draf.id ? x.bank.map((b) => (b.id === draf.id ? baru : b)) : [baru, ...x.bank] }));
    setMemuat(false);
    setDraf(null);
    setGagal(false);
    tampilTos(draf.id ? "Spot tersimpan." : "Spot ditambahkan ke bank foto.");
  };

  const mintaHapus = (sp: SpotBank) => {
    const dipakai = labelSlot(d, sp) !== "Cadangan";
    if (dipakai && d.berjalan === sp.sesi) setDiblok(sp);
    else setHapus(sp);
  };

  const hapusSpot = () => {
    if (!hapus) return;
    tokoGts.ubah((x) => ({
      ...x,
      bank: x.bank.filter((b) => b.id !== hapus.id),
      slot: { ...x.slot, [hapus.sesi]: x.slot[hapus.sesi].map((sl) => (sl?.nama === hapus.nama ? null : sl)) },
    }));
    tampilTos(`${hapus.nama} dihapus dari bank foto.`);
    setHapus(null);
  };

  const pilihFoto = (f: FileList | null) => {
    const berkas = f?.[0];
    if (!berkas || !draf) return;
    const url = typeof URL.createObjectURL === "function" ? URL.createObjectURL(berkas) : undefined;
    setDraf({ ...draf, foto: url });
  };

  const ubahPilihan = (i: number, v: string) => setDraf((x) => {
    if (!x) return x;
    const p = [...x.pilihan] as Draf["pilihan"];
    p[i] = v;
    return { ...x, pilihan: p };
  });

  const ketLaci = draf?.id
    ? (() => {
      const sp = d.bank.find((b) => b.id === draf.id);
      const lb = sp ? labelSlot(d, sp) : "Cadangan";
      return lb === "Cadangan" ? "Bank foto · belum dipakai di slot" : `Bank foto · ${lb} Sesi ${sp?.sesi}`;
    })()
    : "Bank foto";

  return (
    <HalamanModul
      remah={REMAH_GTS}
      judul="Guess the Spot"
      keterangan={KET_GTS}
      tab={TAB_MODUL_ACARA}
      aksi={<Tombol onClick={() => { setDraf(drafBaru()); setGagal(false); setCoba(false); }}>Spot baru</Tombol>}
    >
      {keadaan === "memuat" ? (
        <>
          <MemuatKartu /><MemuatKartu /><MemuatBaris /><MemuatBaris /><MemuatBaris /><MemuatBaris />
        </>
      ) : (
        <>
          <KartuAdmin tanpaPad aria-label="Sesi Guess the Spot">
            {SESI_GTS.map((s) => (
              <div key={s.nomor} className={gayaAdmin.barisKartu}>
                <div className={gayaAdmin.barisKartuTeks}>
                  <span className={teks.title}>{s.judul}</span>
                  <span className={g.redup}>{s.jendela} · {slotTerisi(d, s.nomor)} dari 5 slot</span>
                </div>
                <ChipSesi d={d} sesi={s.nomor} />
                <TautanTeks gelap href={admin(`modul-acara/guess-the-spot/slot/${s.nomor}`)}>Atur slot</TautanTeks>
              </div>
            ))}
          </KartuAdmin>

          {d.bank.length === 0 ? (
            <KosongAdmin ikon="images" judul="Belum ada foto spot" isi="Tambah foto spot Kota Batu untuk Sesi 1 dan Sesi 2. Tiap sesi butuh 5 foto, tanpa spot yang sama." />
          ) : (
            <KartuAdmin aria-labelledby="judul-bank">
              <KepalaKartu judul={<span id="judul-bank">Bank foto · {total} spot</span>} keterangan={`${total} spot Kota Batu. Tiap sesi memakai 5 spot. Tiap foto punya 4 pilihan jawaban, 1 benar.`} />
              <div className={g.saringBaris}>
                <KotakCari label="Cari nama spot" nilai={cari} onUbah={setCari} />
                <div className={g.segmen}>
                  <TabSegmen<Saring> label="Saring sesi" nilai={saring} onPilih={setSaring} pilihan={[{ nilai: "semua", label: "Semua" }, { nilai: "1", label: "Sesi 1" }, { nilai: "2", label: "Sesi 2" }]} />
                </div>
              </div>
              <div className={gayaAdmin.tabelWadah}>
                <table className={gayaAdmin.tabel}>
                  <thead>
                    <tr><th scope="col">Foto</th><th scope="col">Nama spot</th><th scope="col">Kota</th><th scope="col">Sesi</th><th scope="col">Slot</th><th scope="col">Aksi</th></tr>
                  </thead>
                  <tbody>
                    {tampil.map((b) => (
                      <tr key={b.id}>
                        <td className={g.selFoto}><KotakFoto foto={b.foto} alt={`Foto ${b.nama}`} lebar={64} tinggi={48} /></td>
                        <td className={g.selNama}>{b.nama}</td>
                        <td>{b.kota}</td>
                        <td>Sesi {b.sesi}</td>
                        <td>{labelSlot(d, b)}</td>
                        <td>
                          <div className={gayaAdmin.aksiSel}>
                            <IkonAksi ikon="pencil-simple" label={`Ubah ${b.nama}`} onClick={() => bukaUbah(b)} />
                            <IkonAksi ikon="trash" label={`Hapus ${b.nama}`} onClick={() => mintaHapus(b)} />
                          </div>
                        </td>
                      </tr>
                    ))}
                    {tampil.length === 0 ? <tr><td colSpan={6} className={g.selKosong}>Tidak ada spot yang cocok.</td></tr> : null}
                  </tbody>
                </table>
              </div>
              <div className={g.kakiTabel}>
                <p className={g.redup}>Menampilkan {tampil.length} dari {adaSaring ? tersaring.length : total} spot</p>
                {tersaring.length > BATAS ? <TombolTeks onClick={() => setSemua((x) => !x)}>{semua ? `Tampilkan ${BATAS} saja` : "Tampilkan semua"}</TombolTeks> : null}
              </div>
            </KartuAdmin>
          )}
        </>
      )}

      <Laci
        terbuka={draf !== null}
        onTutup={tutupLaci}
        judul={draf?.id ? "Ubah spot" : "Spot baru"}
        keterangan={ketLaci}
        kaki={<><Tombol varian="secondary" onClick={tutupLaci}>Batal</Tombol><Tombol onClick={simpan} memuat={memuat}>Simpan spot</Tombol></>}
      >
        {draf ? (
          <>
            {gagal ? <BannerGalat aksi={<TombolTeks gelap onClick={simpan} disabled={memuat}>Coba lagi</TombolTeks>}>Spot belum tersimpan. Isianmu masih ada, coba simpan lagi.</BannerGalat> : null}
            <KotakFoto foto={draf.foto} alt={draf.nama ? `Foto ${draf.nama}` : "Foto spot"} lebar="100%" tinggi={200} teks={draf.foto ? undefined : draf.nama ? `Foto ${draf.nama}` : "Belum ada foto"} besar />
            <div className={g.fotoBaris}>
              <Tombol varian="secondary" onClick={() => berkasRef.current?.click()}>{draf.foto || draf.id ? "Ganti foto" : "Pilih foto"}</Tombol>
              <p className={g.redup}>JPG atau PNG, sisi terpendek minimal 1080 px. Tanpa tulisan nama tempat.</p>
              <input ref={berkasRef} type="file" accept="image/jpeg,image/png" hidden onChange={(e) => pilihFoto(e.target.files)} aria-label="Pilih berkas foto spot" />
            </div>
            <Input label="Nama spot" value={draf.nama} onChange={(e) => setDraf({ ...draf, nama: e.target.value })} galat={coba && !draf.nama.trim() ? "Tulis nama spot." : undefined} />
            <fieldset className={g.kelompokIsian}>
              <legend className={g.labelKecil}>Pilihan jawaban</legend>
              {draf.pilihan.map((p, i) => (
                <div key={i} className={g.opsiBaris}>
                  <label className={g.opsiRadio}>
                    <input type="radio" name="jawaban-benar" checked={draf.benar === i} onChange={() => setDraf({ ...draf, benar: i as Draf["benar"] })} aria-label={`Pilihan ${i + 1} benar`} />
                    <span aria-hidden className={g.radioBulat} />
                  </label>
                  <input className={draf.benar === i ? g.opsiIsiPilih : g.opsiIsi} value={p} placeholder={`Pilihan ${i + 1}`} aria-label={`Pilihan jawaban ${i + 1}`} onChange={(e) => ubahPilihan(i, e.target.value)} />
                </div>
              ))}
              <p className={coba && !pilihanSah ? g.galat : g.redup}>Centang satu jawaban yang benar.</p>
            </fieldset>
            <div className={g.kelompokIsian}>
              <p className={g.labelKecil} id="label-sesi-spot">Sesi</p>
              <TabSegmen<"1" | "2"> label="Sesi" nilai={String(draf.sesi) as "1" | "2"} onPilih={(v) => setDraf({ ...draf, sesi: Number(v) as IdSesiGts })} pilihan={[{ nilai: "1", label: "Sesi 1" }, { nilai: "2", label: "Sesi 2" }]} />
            </div>
          </>
        ) : null}
      </Laci>

      <Dialog
        terbuka={hapus !== null}
        onTutup={() => setHapus(null)}
        judul="Hapus spot?"
        kaki={<><Tombol varian="secondary" onClick={() => setHapus(null)}>Batal</Tombol><Tombol varian="danger" onClick={hapusSpot}>Hapus spot</Tombol></>}
      >
        {hapus?.nama} keluar dari bank foto dan dari urutan Sesi {hapus?.sesi}. Fotonya ikut terhapus.
      </Dialog>

      <Dialog terbuka={diblok !== null} onTutup={() => setDiblok(null)} judul="Spot belum bisa dihapus" kaki={<Tombol varian="secondary" onClick={() => setDiblok(null)}>Tutup</Tombol>}>
        {diblok?.nama} dipakai di Sesi {diblok?.sesi} yang sedang berjalan. Hapus sesudah panitia menutup sesi, atau ganti dulu di urutan sesi.
      </Dialog>
      {tos}
    </HalamanModul>
  );
}
