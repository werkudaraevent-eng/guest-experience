"use client";

import { useRef, useState } from "react";
import { teks } from "../../../theme/Tema";
import { Chip, Tombol, type NadaChip } from "../../../ui/dasar";
import type { PropsLayar } from "../../tipe";
import { HalamanKelola, IkonAksi, KartuAdmin, KepalaKartu, Laci, Pilihan, simpanTiruan, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { PETA_ADMIN as P, TITIK_AWAL, bacaKoordinat, jarakMeter, teksJarak, type TitikPeta } from "./data-lokal";
import { LabelKecil, MedanTeks, gayaLokal as l } from "./Lokal";
import m from "./peta.module.css";

const gabung = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");
const BATAS_METER = 3000;

const NADA_CATATAN: Record<NonNullable<TitikPeta["catatan"]>, NadaChip> = {
  "Jam buka kosong": "netral",
  "Telepon kosong": "netral",
  "Ada catatan pengumpul data": "peringatan",
  "Ditambah panitia": "primary",
  "Di luar 3 km": "bahaya",
};

type Isian = { tautan: string; nama: string; kategori: string; jamBuka: string; catatan: string; alamat: string; telepon: string };
const ISIAN_KOSONG: Isian = { tautan: "", nama: "", kategori: "Makan", jamBuka: "", catatan: "", alamat: "", telepon: "" };

type LaciTitik = { mode: "tambah" | "ubah"; id?: string; isian: Isian } | null;

/**
 * Admin · Peta sekitar hotel · Daftar (58219). Keadaan: `tambah` (laci 58423, contoh Warung Sate Contoh),
 * `luar-3-km` (58689, titik 3,2 km ditolak), `gagal-simpan` (simpan pertama gagal).
 */
export function PetaSekitarHotel(_: PropsLayar) {
  const keadaan = useKeadaanDemo();
  const [titik, setTitik] = useState<TitikPeta[]>(TITIK_AWAL);
  const [laci, setLaci] = useState<LaciTitik>(null);
  const [pusatTerbuka, setPusatTerbuka] = useState(false);
  const [pusat, setPusat] = useState({ hotel: P.pusat.hotel, koordinat: P.pusat.koordinat });
  const [isianPusat, setIsianPusat] = useState(pusat);
  const [galatNama, setGalatNama] = useState<string>();
  const [memuat, setMemuat] = useState(false);
  const [tos, tampilkanTos] = useTos();
  const gagalPertama = useRef(true);

  const [keadaanLalu, setKeadaanLalu] = useState<string | null>(null);
  if (keadaan !== keadaanLalu) {
    setKeadaanLalu(keadaan);
    if (keadaan === "tambah") setLaci({ mode: "tambah", isian: { ...P.contohDalam } });
    else if (keadaan === "luar-3-km") setLaci({ mode: "tambah", isian: { ...ISIAN_KOSONG, tautan: P.contohLuar.tautan } });
  }

  const isian = laci?.isian;
  const koordinat = isian?.tautan.trim() ? bacaKoordinat(isian.tautan) : null;
  const meter = koordinat ? jarakMeter(koordinat) : null;
  const diLuar = meter !== null && meter > BATAS_METER;
  const pesanTautan = !isian?.tautan.trim()
    ? undefined
    : !koordinat
      ? { galat: "Koordinat tidak terbaca. Salin ulang tautan dari tombol Bagikan di Google Maps." }
      : diLuar
        ? { galat: `Titik ini ${teksJarak(meter!)} dari hotel, di luar batas peta` }
        : { berhasil: `Koordinat terbaca: ${koordinat.teks}. ${teksJarak(meter!)} dari hotel, di dalam batas peta.` };

  function ubah(isi: Partial<Isian>) {
    if (laci) setLaci({ ...laci, isian: { ...laci.isian, ...isi } });
    if (isi.nama !== undefined) setGalatNama(undefined);
  }

  function tutup() { setLaci(null); setGalatNama(undefined); }

  async function simpan() {
    if (!laci || !isian) return;
    const butuhKoordinat = laci.mode === "tambah";
    if (butuhKoordinat && (!koordinat || diLuar)) return;
    if (!isian.nama.trim()) { setGalatNama("Isi nama tempat."); return; }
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
    if (laci.mode === "ubah" && laci.id) {
      setTitik((d) => d.map((t) => (t.id === laci.id ? { ...t, nama: isian.nama.trim(), kategori: isian.kategori, alamat: isian.alamat.trim(), jamBuka: isian.jamBuka.trim(), catatanPeserta: isian.catatan.trim(), telepon: isian.telepon.trim() } : t)));
      tampilkanTos("Titik diperbarui.");
    } else {
      const baru: TitikPeta = {
        id: `baru-${titik.length + 1}`, nama: isian.nama.trim(), jarak: teksJarak(meter!), meter: Math.round(meter!), alamat: isian.alamat.trim() || "Alamat kosong",
        kategori: isian.kategori, catatan: "Ditambah panitia", jamBuka: isian.jamBuka.trim(), catatanPeserta: isian.catatan.trim(), telepon: isian.telepon.trim(),
      };
      setTitik((d) => [...d, baru]);
      tampilkanTos(`${baru.nama} ditambahkan ke peta.`);
    }
    setLaci(null);
  }

  function ubahTampil(t: TitikPeta) {
    setTitik((d) => d.map((x) => (x.id === t.id ? { ...x, disembunyikan: !x.disembunyikan } : x)));
    tampilkanTos(t.disembunyikan ? `${t.nama} tampil lagi di peta.` : `${t.nama} disembunyikan dari peta.`);
  }

  function hapus(t: TitikPeta) {
    setTitik((d) => d.filter((x) => x.id !== t.id));
    setLaci(null);
    tampilkanTos(`${t.nama} dihapus dari peta.`);
  }

  const bisaSimpan = !!laci && (laci.mode === "ubah" || (!!koordinat && !diLuar));
  const sedangDiubah = laci?.mode === "ubah" ? titik.find((t) => t.id === laci.id) : undefined;

  return (
    <HalamanKelola
      remah={["WAM", "Untuk peserta", "Peta sekitar hotel"]}
      judul="Peta sekitar hotel"
      keterangan={P.keterangan}
      aksi={<Tombol onClick={() => setLaci({ mode: "tambah", isian: ISIAN_KOSONG })}>Tambah titik</Tombol>}
    >
      <div className={m.duaKolom}>
        <KartuAdmin>
          <KepalaKartu judul="Titik pusat acara" keterangan={P.pusat.teks} />
          <dl className={m.info}>
            <div><LabelKecil as="dt">Hotel</LabelKecil><dd className={teks.title}>{pusat.hotel}</dd></div>
            <div><LabelKecil as="dt">Koordinat</LabelKecil><dd className={teks.title}>{pusat.koordinat}</dd></div>
            <div><LabelKecil as="dt">Radius peta</LabelKecil><dd className={teks.title}>{P.pusat.radius}</dd></div>
          </dl>
          <div><Tombol varian="secondary" onClick={() => { setIsianPusat(pusat); setPusatTerbuka(true); }}>Ganti titik pusat</Tombol></div>
        </KartuAdmin>
        <KartuAdmin>
          <KepalaKartu judul="Sumber data" />
          <dl className={m.sumber}>
            {P.sumber.map((s) => (
              <div key={s.label}><LabelKecil as="dt">{s.label}</LabelKecil><dd className={teks.bodyM}>{s.isi}</dd></div>
            ))}
          </dl>
          <p className={gabung(teks.bodyS, l.redup)}>{P.sumberCatatan}</p>
        </KartuAdmin>
      </div>

      {P.kategori.map((k) => {
        const isi = titik.filter((t) => t.kategori === k.id);
        const tambahan = isi.length - TITIK_AWAL.filter((t) => t.kategori === k.id).length;
        return (
          <section key={k.id} className={m.kategori} aria-labelledby={`kat-${k.id}`}>
            <div className={m.kepalaKategori}>
              <h2 id={`kat-${k.id}`} className={teks.heading2}>{k.id}</h2>
              <span className={gabung(teks.bodyS, l.redup)}>{`${k.jumlah + tambahan} titik`}</span>
            </div>
            <KartuAdmin tanpaPad>
              <ul className={m.daftar}>
                {isi.map((t) => (
                  <li key={t.id} className={m.baris}>
                    <div className={m.barisTeks}>
                      <span className={teks.title}>{t.nama}</span>
                      <span className={gabung(teks.bodyS, l.redup)}>{`${t.jarak} dari hotel · ${t.alamat}`}</span>
                    </div>
                    {t.disembunyikan ? <Chip nada="peringatan">Disembunyikan</Chip> : t.catatan ? <Chip nada={NADA_CATATAN[t.catatan]}>{t.catatan}</Chip> : null}
                    <span className={m.aksi}>
                      <IkonAksi ikon={t.disembunyikan ? "eye" : "eye-slash"} label={t.disembunyikan ? `Tampilkan ${t.nama}` : `Sembunyikan ${t.nama}`} onClick={() => ubahTampil(t)} />
                      <IkonAksi ikon="pencil-simple" label={`Ubah ${t.nama}`} onClick={() => { setGalatNama(undefined); setLaci({ mode: "ubah", id: t.id, isian: { tautan: "", nama: t.nama, kategori: t.kategori, jamBuka: t.jamBuka ?? "", catatan: t.catatanPeserta ?? "", alamat: t.alamat, telepon: t.telepon ?? "" } }); }} />
                    </span>
                  </li>
                ))}
              </ul>
              {isi.length === 0 ? <p className={gabung(teks.bodyS, l.redup, m.kosong)}>Belum ada titik di kategori ini.</p> : null}
            </KartuAdmin>
          </section>
        );
      })}

      <Laci
        terbuka={!!laci}
        onTutup={tutup}
        judul={laci?.mode === "ubah" ? "Ubah titik" : "Tambah titik"}
        keterangan={laci?.mode === "tambah" ? P.laciKeterangan : undefined}
        kaki={
          <>
            {sedangDiubah ? <Tombol varian="danger" onClick={() => hapus(sedangDiubah)} className={m.hapusKiri}>Hapus</Tombol> : null}
            <Tombol varian="secondary" onClick={tutup}>Batal</Tombol>
            <Tombol memuat={memuat} disabled={!bisaSimpan} onClick={simpan}>Simpan</Tombol>
          </>
        }
      >
        {isian ? (
          <>
            {laci?.mode === "tambah" ? (
              <MedanTeks
                label="Tempel tautan Google Maps" ikon="map-pin" value={isian.tautan} onUbah={(v) => ubah({ tautan: v })}
                placeholder="https://maps.google.com/maps/place/" inputMode="url" galat={pesanTautan?.galat} berhasil={pesanTautan?.berhasil}
              />
            ) : null}
            <MedanTeks label="Nama tempat" batas={120} value={isian.nama} onUbah={(v) => ubah({ nama: v })} galat={galatNama} />
            <Pilihan label="Kategori" pilihan={P.kategori.map((k) => k.id)} value={isian.kategori} onChange={(e) => ubah({ kategori: e.target.value })} />
            <MedanTeks label="Jam buka (boleh kosong)" batas={160} value={isian.jamBuka} onUbah={(v) => ubah({ jamBuka: v })} bantuan={P.bantuJam} />
            <MedanTeks label="Catatan untuk peserta (boleh kosong)" batas={300} multibaris value={isian.catatan} onUbah={(v) => ubah({ catatan: v })} bantuan={P.bantuCatatan} />
            <MedanTeks label="Alamat (boleh kosong)" value={isian.alamat} onUbah={(v) => ubah({ alamat: v })} />
            <MedanTeks label="Telepon (boleh kosong)" value={isian.telepon} onUbah={(v) => ubah({ telepon: v })} inputMode="tel" />
          </>
        ) : null}
      </Laci>

      <Laci
        terbuka={pusatTerbuka}
        onTutup={() => setPusatTerbuka(false)}
        judul="Ganti titik pusat"
        keterangan={P.pusat.teks}
        kaki={
          <>
            <Tombol varian="secondary" onClick={() => setPusatTerbuka(false)}>Batal</Tombol>
            <Tombol
              disabled={!isianPusat.hotel.trim() || !bacaKoordinat(`@${isianPusat.koordinat.replace(/\s/g, "")}`)}
              onClick={() => { setPusat({ hotel: isianPusat.hotel.trim(), koordinat: isianPusat.koordinat.trim() }); setPusatTerbuka(false); tampilkanTos("Titik pusat diganti."); }}
            >Simpan</Tombol>
          </>
        }
      >
        <MedanTeks label="Hotel" value={isianPusat.hotel} onUbah={(v) => setIsianPusat((s) => ({ ...s, hotel: v }))} />
        <MedanTeks label="Koordinat" value={isianPusat.koordinat} onUbah={(v) => setIsianPusat((s) => ({ ...s, koordinat: v }))} bantuan="Lintang, bujur. Mis. -7.88567, 112.52135." />
      </Laci>
      {tos}
    </HalamanKelola>
  );
}
