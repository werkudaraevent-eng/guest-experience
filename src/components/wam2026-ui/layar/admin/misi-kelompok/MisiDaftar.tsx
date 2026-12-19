"use client";

import { useEffect, useRef, useState } from "react";
import { teks } from "../../../theme/Tema";
import { Chip, Tombol } from "../../../ui/dasar";
import type { PropsLayar } from "../../tipe";
import { Dialog, IkonAksi, simpanTiruan, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { barisAturan, barisHitungan, type JenisMisiAdmin, type MisiAdmin } from "./data-lokal";
import { LaciMisi, type HasilLaci } from "./LaciMisi";
import { KosongKartu } from "./Lokal";
import { KET_MISI_KELOMPOK, KET_MISI_MANDIRI, KerangkaMisi, TEKS_PERSIAPAN } from "./MisiBersama";
import { tokoMisi, useMisi } from "./toko";
import m from "./misi.module.css";

/*
 * Daftar misi per tema: tab Kelompok (63949) dan Mandiri (120118). Keadaan dari ?keadaan=:
 * kosong (99701), hapus (99334, dialog untuk Foto kelompok lengkap), ubah (64316, laci Tiga kelompok satu foto),
 * ubah-lokasi (64615, laci Alun-Alun Batu), gagal-simpan (simpan pertama gagal, coba lagi berhasil).
 * Misi baru, ubah, hapus, aktif dan mati hanya di memori.
 */

const gabung = (...x: (string | false | undefined)[]) => x.filter(Boolean).join(" ");

function ringkasDari(h: HasilLaci): string {
  const bagian: string[] = [];
  if (h.lokasi?.nama) bagian.push(`Foto di ${h.lokasi.nama}, radius ${h.lokasi.radius || "100"} m`);
  if (h.tandai?.jumlah) bagian.push(`Tandai ${h.tandai.jumlah} ${h.tandai.siapa.toLowerCase()}`);
  if (h.pose?.label) bagian.push(h.pose.label);
  if (h.jam?.mulai) bagian.push(`${h.jam.mulai} sampai ${h.jam.sampai}`);
  return bagian.length ? bagian.join(" · ") : "Foto langsung dari kamera aplikasi";
}

function DaftarMisi({ jenis }: { jenis: JenisMisiAdmin }) {
  const keadaan = useKeadaanDemo();
  const s = useMisi();
  const [tos, tampilkanTos] = useTos();
  const [laci, setLaci] = useState<{ misi: MisiAdmin | null; kunci: number } | null>(null);
  const [hapus, setHapus] = useState<MisiAdmin | null>(null);
  const [menghapus, setMenghapus] = useState(false);
  const gagalBerikut = useRef(false);

  useEffect(() => {
    gagalBerikut.current = keadaan === "gagal-simpan";
    const cari = (id: string) => tokoMisi.ambil().misi.find((x) => x.id === id) ?? null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- keadaan demo dari ?keadaan= baru ada sesudah mount (hidrasi); efek ini juga mengisi ref dan membaca toko misi
    if (keadaan === "hapus") setHapus(cari("foto-kelompok-lengkap"));
    if (keadaan === "ubah") setLaci({ misi: cari("tiga-kelompok"), kunci: Date.now() });
    if (keadaan === "ubah-lokasi") setLaci({ misi: cari("alun-alun-batu"), kunci: Date.now() });
  }, [keadaan]);

  const daftar = keadaan === "kosong" ? [] : s.misi.filter((x) => x.jenis === jenis);
  const tema: string[] = [];
  for (const x of daftar) if (!tema.includes(x.tema)) tema.push(x.tema);
  const totalPoin = daftar.reduce((a, x) => a + x.poin, 0);
  const aktif = daftar.filter((x) => x.aktif).length;

  async function cobaSimpan(): Promise<boolean> {
    const gagal = gagalBerikut.current;
    gagalBerikut.current = false;
    try {
      await simpanTiruan(gagal);
      return true;
    } catch {
      tampilkanTos("Misi belum tersimpan. Coba lagi.", true);
      return false;
    }
  }

  async function simpanLaci(h: HasilLaci): Promise<boolean> {
    if (!(await cobaSimpan())) return false;
    const lama = laci?.misi;
    tokoMisi.atur((st) => {
      if (lama) return { ...st, misi: st.misi.map((x) => (x.id === lama.id ? { ...x, ...h } : x)) };
      const temaPertama = st.misi.find((x) => x.jenis === jenis)?.tema ?? (jenis === "kelompok" ? "Foto Kelompok" : "Kenalan dan gaya");
      const baru: MisiAdmin = {
        ...h, id: `baru-${Date.now()}`, jenis, tema: temaPertama, ringkas: ringkasDari(h),
        akhiranMaks: jenis === "kelompok" ? " per kelompok" : " per orang", selesai: 0, menunggu: 0, ditolak: 0,
      };
      return { ...st, misi: [...st.misi, baru] };
    });
    tampilkanTos(lama ? "Misi tersimpan." : "Misi baru tersimpan.");
    return true;
  }

  async function ubahAktif(x: MisiAdmin) {
    if (!(await cobaSimpan())) return;
    tokoMisi.atur((st) => ({ ...st, misi: st.misi.map((y) => (y.id === x.id ? { ...y, aktif: !y.aktif } : y)) }));
    tampilkanTos(x.aktif ? `${x.judul} dimatikan.` : `${x.judul} aktif lagi.`);
  }

  async function konfirmasiHapus() {
    if (!hapus) return;
    setMenghapus(true);
    const ok = await cobaSimpan();
    setMenghapus(false);
    if (!ok) return;
    tokoMisi.atur((st) => ({ ...st, misi: st.misi.filter((y) => y.id !== hapus.id) }));
    tampilkanTos(`${hapus.judul} dihapus.`);
    setHapus(null);
  }

  const kosong = daftar.length === 0;
  return (
    <KerangkaMisi
      keterangan={jenis === "kelompok" ? KET_MISI_KELOMPOK : KET_MISI_MANDIRI}
      kosong={keadaan === "kosong"}
      mandiri={jenis === "mandiri"}
      aksi={<Tombol onClick={() => setLaci({ misi: null, kunci: Date.now() })}>Misi baru</Tombol>}
    >
      {kosong ? (
        <KosongKartu
          ikon="target"
          judul="Belum ada misi"
          isi={jenis === "kelompok" ? "Tambah misi foto untuk kelompok. Poin tiap misi antara 30 dan 150." : "Tambah misi foto yang dikerjakan sendiri. Poin tiap misi antara 30 dan 150."}
        />
      ) : (
        <>
          <p className={m.paragraf}>{TEKS_PERSIAPAN}</p>
          <div className={m.ringkas}>
            <span>{daftar.length} misi · {totalPoin} poin · {tema.length} tema</span>
            <Chip nada="sukses">{aktif} aktif</Chip>
          </div>
          {tema.map((t) => {
            const isi = daftar.filter((x) => x.tema === t);
            return (
              <section key={t} className={m.tema} aria-label={t}>
                <div className={m.temaKepala}>
                  <h2 className={teks.heading2}>{t}</h2>
                  <span className={m.temaPoin}>{isi.reduce((a, x) => a + x.poin, 0)} poin</span>
                </div>
                <div className={m.daftar}>
                  {isi.map((x) => (
                    <div key={x.id} className={gabung(m.baris, !x.aktif && m.barisMati)}>
                      <div className={m.barisTeks}>
                        <h3 className={m.barisJudul}>{x.judul}</h3>
                        <div className={m.chips}>
                          {x.aktif ? <Chip nada="sukses">Aktif</Chip> : <Chip>Mati</Chip>}
                          <Chip nada="primary">{x.poin} poin</Chip>
                          {x.tinjauDulu ? <Chip nada="peringatan">Ditinjau dulu</Chip> : null}
                          {x.deteksi !== "Hanya yang pasti cocok" ? <Chip>Deteksi dari Momen: {x.deteksi}</Chip> : null}
                        </div>
                        <p className={m.meta}>{barisAturan(x)}</p>
                        <p className={m.meta}>{barisHitungan(x)}</p>
                      </div>
                      <div className={m.aksi}>
                        <IkonAksi ikon="pencil-simple" label={`Ubah ${x.judul}`} onClick={() => setLaci({ misi: x, kunci: Date.now() })} />
                        <IkonAksi ikon="check-circle" label={x.aktif ? `Matikan ${x.judul}` : `Aktifkan ${x.judul}`} onClick={() => ubahAktif(x)} />
                        <IkonAksi ikon="trash" label={`Hapus ${x.judul}`} onClick={() => setHapus(x)} />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </>
      )}

      {laci ? <LaciMisi key={laci.kunci} terbuka misi={laci.misi} jenis={jenis} onTutup={() => setLaci(null)} onSimpan={simpanLaci} /> : null}

      <Dialog
        terbuka={!!hapus}
        onTutup={() => setHapus(null)}
        judul="Hapus misi?"
        kaki={
          <>
            <Tombol varian="secondary" onClick={() => setHapus(null)}>Batal</Tombol>
            <Tombol varian="danger" memuat={menghapus} onClick={konfirmasiHapus}>Hapus misi</Tombol>
          </>
        }
      >
        {hapus ? <p>{hapus.judul} keluar dari daftar misi semua kelompok. Poin yang sudah masuk ke kelompok tidak berubah.</p> : null}
      </Dialog>
      {tos}
    </KerangkaMisi>
  );
}

/** [63949] Admin · Misi · Daftar (tab Kelompok). */
export function MisiKelompok(_: PropsLayar) {
  return <DaftarMisi jenis="kelompok" />;
}

/** [120118] Admin · Misi · Daftar misi mandiri (tab Mandiri). */
export function MisiMandiri(_: PropsLayar) {
  return <DaftarMisi jenis="mandiri" />;
}
