"use client";

import { useRouter } from "next/navigation";
import { PERINGKAT_MISI } from "../../../data";
import { Tombol, TombolTautan } from "../../../ui";
import { RUTE, app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { KeadaanMisi, TopBarMisi } from "./bersama";
import { cariMisi } from "./data-lokal";

export type JenisKeadaan = "tanpa-kelompok" | "kerja-bagus" | "berhasil" | "terkirim" | "peringkat" | "galat" | "sinyal-lemah" | "belum-dibuka";

const KE_DAFTAR = app(RUTE.misi);

/**
 * Layar keadaan Misi kelompok: tanpa kelompok [23566], kerja bagus [34789], misi berhasil [34768], foto terkirim [34747],
 * peringkat belum dibuka [34726], belum bisa dimuat [34705], sinyal lemah [34684], misi belum dibuka [34663].
 */
export function KeadaanLayar({ jenis }: PropsLayar & { jenis: JenisKeadaan }) {
  const router = useRouter();
  const lengkap = cariMisi("foto-kelompok-lengkap")!;
  const oke = <TombolTautan href={KE_DAFTAR}>Oke, siap</TombolTautan>;
  const isi = (() => {
    switch (jenis) {
      case "tanpa-kelompok":
        return <KeadaanMisi ikon="users-three" nada="deep" judul="Kamu belum masuk kelompok" isi="Hubungi panitia supaya kamu dimasukkan." aksi={<TombolTautan href={app(RUTE.bantuan)}>Hubungi panitia</TombolTautan>} />;
      case "kerja-bagus":
        return <KeadaanMisi ikon="check-circle" nada="hijau" gelembung={{ kecil: "hijau", besar: "hijau" }} judul="Kerja bagus" isi="Fotomu bikin Paralayang naik poin." aksi={oke} />;
      case "berhasil":
        return <KeadaanMisi ikon="check-circle" nada="hijau" gelembung={{ kecil: "hijau", besar: "hijau" }} judul="Misi berhasil" isi={`+${lengkap.poin} poin masuk ke Paralayang.`} aksi={oke} />;
      case "terkirim":
        return <KeadaanMisi ikon="paper-plane-tilt" nada="kuning" gelembung={{ kecil: "rose", besar: "kuning" }} judul="Foto terkirim" isi="Panitia akan segera mengecek. Poin masuk setelah disetujui." aksi={<TombolTautan href={KE_DAFTAR}>Kembali ke daftar misi</TombolTautan>} />;
      case "peringkat":
        return <KeadaanMisi ikon="trophy" judul={PERINGKAT_MISI.kosongJudul} isi={PERINGKAT_MISI.kosongIsi} />;
      case "galat":
        return <KeadaanMisi ikon="warning-circle" judul="Misi belum bisa dimuat" isi="Coba lagi sebentar lagi." aksi={<Tombol onClick={() => router.push(KE_DAFTAR)}>Coba lagi</Tombol>} />;
      case "sinyal-lemah":
        return <KeadaanMisi ikon="wifi-slash" judul="Sinyal sedang lemah" isi="Misi tampil lagi begitu HP tersambung." />;
      default:
        return <KeadaanMisi ikon="flag" judul="Misi belum dibuka" isi="Misi akan muncul di sini begitu panitia membukanya." />;
    }
  })();
  const judul = jenis === "terkirim" ? "Kirim bukti" : jenis === "peringkat" ? "Peringkat" : "Misi kelompok";
  return (
    <div>
      <TopBarMisi judul={judul} kembaliKe={jenis === "peringkat" ? app(`${RUTE.misi}/progres`) : KE_DAFTAR} />
      {isi}
    </div>
  );
}
