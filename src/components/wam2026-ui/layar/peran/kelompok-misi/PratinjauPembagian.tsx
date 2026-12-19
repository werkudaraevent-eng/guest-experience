"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { KELOMPOK, PESERTA } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Ikon, LencanaKelompok, Sheet, Tombol, TopBar, useToast } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { ChipUkuran, dalamBatas } from "./bersama";
import { PRATINJAU } from "./data-lokal";
import { useToko } from "./toko";
import s from "./km.module.css";

/* Panitia · Bagi kelompok · Pratinjau keseimbangan (72956) dan Konfirmasi terbitkan (73108), halaman 18. */

export function PratinjauPembagian({ awal }: { awal?: "konfirmasi" }) {
  const router = useRouter();
  const toast = useToast();
  const toko = useToko();
  const [konfirmasi, setKonfirmasi] = useState(awal === "konfirmasi");
  const ukuran = KELOMPOK.map((k) => toko.anggota[k.id].length);
  const seragam = ukuran.every((n) => n === ukuran[0]);

  const terbitkan = () => {
    setKonfirmasi(false);
    toast(`${KELOMPOK.length} kelompok terbit.`);
    router.push(app(RP.kelompok));
  };

  return (
    <>
      <TopBar judul="Pratinjau pembagian" kembaliKe={app(`${RP.kelompok}/bagi`)} />
      <div className={s.isi}>
        <div className={s.ringkas}>
          <p className={`${teks.bodyS} ${s.redup}`}>{KELOMPOK.length} kelompok · {PESERTA.length} peserta</p>
          {seragam ? <ChipUkuran>Semua {ukuran[0]} orang</ChipUkuran> : null}
        </div>
        <p className={`${teks.bodyS} ${s.redup}`}>Belum terbit. Peserta belum melihat kelompoknya. Ketuk kelompok untuk memindahkan orang.</p>
        <ul className={s.daftar}>
          {PRATINJAU.map((p) => {
            const k = KELOMPOK.find((x) => x.id === p.kelompok)!;
            const n = toko.anggota[k.id].length;
            return (
              <li key={k.id}>
                <Link href={app(`${RP.kelompok}/${k.id}`)} className={s.kartuPratinjau}>
                  <span className={s.kartuPratinjauAtas}>
                    <LencanaKelompok kelompok={{ ...k, nama: toko.nama[k.id] }} />
                    <span className={s.teks}>
                      <span className={teks.title}>{toko.nama[k.id]}</span>
                      <span className={`${teks.bodyS} ${s.redup}`}>Kelompok {k.nomor}</span>
                    </span>
                    <ChipUkuran aman={dalamBatas(n)}>{n} orang</ChipUkuran>
                    <Ikon nama="caret-right" className={s.panah} />
                  </span>
                  <dl className={s.statistik}>
                    <div><dt>MBTI</dt><dd>{p.mbti}</dd></div>
                    <div><dt>Pimpinan</dt><dd>{p.pimpinan} orang</dd></div>
                    <div><dt>Kuesioner</dt><dd>{p.kuesioner}</dd></div>
                  </dl>
                  <span className={s.rincian}>{p.rincian}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className={`${teks.bodyS} ${s.redup}`}>Skor kuesioner 0 sampai 100: makin tinggi, jawaban anggota makin saling melengkapi. Cara hitung masih DRAF.</p>
        <div className={s.aksi}>
          <Tombol penuh onClick={() => setKonfirmasi(true)}>Terbitkan kelompok</Tombol>
          <Tombol varian="secondary" penuh onClick={() => router.push(app(`${RP.kelompok}/bagi`))}>Bagi ulang</Tombol>
        </div>
      </div>
      <Sheet
        terbuka={konfirmasi}
        onTutup={() => setKonfirmasi(false)}
        judul={`Terbitkan ${KELOMPOK.length} kelompok?`}
        varian="konfirmasi"
        aksi={
          <>
            <Tombol penuh onClick={terbitkan}>Terbitkan</Tombol>
            <Tombol varian="quiet" penuh onClick={() => setKonfirmasi(false)}>Batal</Tombol>
          </>
        }
      >
        <p className={`${teks.bodyM} ${s.redup}`}>
          Semua {PESERTA.length} peserta langsung melihat kelompok dan anggotanya. Panitia masih bisa memindahkan orang sesudahnya.
        </p>
      </Sheet>
    </>
  );
}

export const PratinjauKonfirmasi = () => <PratinjauPembagian awal="konfirmasi" />;
