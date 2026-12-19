"use client";

import { useEffect, useRef, useState } from "react";
import { Tombol } from "../../../ui/dasar";
import type { PropsLayar } from "../../tipe";
import { KartuAdmin, KepalaKartu, gayaAdmin as k, simpanTiruan, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { BannerPeringatan, Centang, Isian } from "./Lokal";
import { KerangkaMisi } from "./MisiBersama";
import { tokoMisi, useMisi } from "./toko";
import m from "./misi.module.css";

/*
 * [65512] Admin · Misi · Pengaturan: radius bawaan, ketelitian lokasi terburuk, peringkat terbuka.
 * [65584] ?keadaan=menunggu-sistem: banner kuning, simpan ditolak. ?keadaan=gagal-simpan: simpan pertama gagal.
 */

export function MisiPengaturan(_: PropsLayar) {
  const keadaan = useKeadaanDemo();
  const s = useMisi();
  const [tos, tampilkanTos] = useTos();
  const [radius, setRadius] = useState(s.pengaturan.radius);
  const [ketelitian, setKetelitian] = useState(s.pengaturan.ketelitian);
  const [terbuka, setTerbuka] = useState(s.pengaturan.peringkatTerbuka);
  const [galat, setGalat] = useState<{ radius?: string; ketelitian?: string }>({});
  const [memuat, setMemuat] = useState(false);
  const gagalBerikut = useRef(false);
  const menunggu = keadaan === "menunggu-sistem";

  useEffect(() => { gagalBerikut.current = keadaan === "gagal-simpan"; }, [keadaan]);

  async function simpan() {
    const g: typeof galat = {};
    const bulatPositif = (v: string) => /^\d+$/.test(v.trim()) && Number(v) > 0;
    if (!bulatPositif(radius)) g.radius = "Isi radius dalam meter, lebih dari 0.";
    if (!bulatPositif(ketelitian)) g.ketelitian = "Isi ketelitian dalam meter, lebih dari 0.";
    setGalat(g);
    if (g.radius || g.ketelitian) return;
    setMemuat(true);
    const gagal = menunggu || gagalBerikut.current;
    gagalBerikut.current = false;
    try {
      await simpanTiruan(gagal);
    } catch {
      setMemuat(false);
      tampilkanTos(menunggu ? "Belum bisa disimpan. Misi menunggu pembaruan sistem." : "Pengaturan belum tersimpan. Coba lagi.", true);
      return;
    }
    setMemuat(false);
    tokoMisi.atur((st) => ({ ...st, pengaturan: { radius: radius.trim(), ketelitian: ketelitian.trim(), peringkatTerbuka: terbuka } }));
    tampilkanTos("Pengaturan misi tersimpan.");
  }

  return (
    <KerangkaMisi>
      {menunggu ? <BannerPeringatan>Misi menunggu pembaruan sistem, jadi isinya belum bisa disimpan. Hubungi tim CoE.</BannerPeringatan> : null}
      <KartuAdmin aria-label="Pengaturan misi">
        <KepalaKartu judul="Pengaturan misi" keterangan="Angka awal hanya contoh sampai pemilik memutuskan. Perubahan berlaku untuk misi berikutnya yang dikerjakan." />
        <div className={m.formAtur}>
          <div className={k.duaKolom}>
            <Isian label="Radius bawaan (m)" inputMode="numeric" value={radius} onUbah={setRadius} galat={galat.radius} bantuan="Dipakai misi yang tidak mengisi radius sendiri." />
            <Isian label="Ketelitian lokasi terburuk (m)" inputMode="numeric" value={ketelitian} onUbah={setKetelitian} galat={galat.ketelitian} bantuan="Lokasi HP yang lebih kasar dari ini ditolak, supaya radius kecil tidak lolos karena kebetulan." />
          </div>
          <Centang label="Peringkat terbuka untuk peserta" nyala={terbuka} onUbah={setTerbuka} />
          <Tombol memuat={memuat} onClick={simpan}>Simpan pengaturan</Tombol>
        </div>
      </KartuAdmin>
      {tos}
    </KerangkaMisi>
  );
}
