"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { KELOMPOK, cariOrang, isPimpinan } from "../../../data/orang";
import type { IdKelompok, Orang } from "../../../data/types";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, LencanaKelompok, Sheet, Tombol, TopBar } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { AvatarInisial, ChipUkuran, TandaRadio, dalamBatas } from "./bersama";
import { KURSI_CADANGAN, UKURAN_MAKS, UKURAN_MIN, namaTampil } from "./data-lokal";
import { kelompokDari, pindahkan, tampilToast, useToko, type KeadaanToko } from "./toko";
import s from "./km.module.css";

/*
 * Panitia · Pindahkan, halaman 18: Pilih tujuan (20382), Di luar 9 sampai 11 dan Tukar dengan (20464),
 * Konfirmasi (20522). Sesudah pindah, kembali ke Detail kelompok asal dengan toast Batalkan (20592).
 */

const BATAS = `${UKURAN_MIN} sampai ${UKURAN_MAKS}`;
const idKelompok = (id: string | undefined, cadangan: IdKelompok): IdKelompok => (KELOMPOK.some((k) => k.id === id) ? (id as IdKelompok) : cadangan);

/** Ukuran yang dihitung untuk batas: anggota + kursi cadangan demo. */
const ukuranEfektif = (toko: KeadaanToko, id: IdKelompok) => toko.anggota[id].length + (KURSI_CADANGAN[id] ?? 0);

/** Perlu tukar bila tujuan atau asal keluar dari 9 sampai 11 sesudah pindah. */
export function perluTukar(toko: KeadaanToko, asal: IdKelompok, ke: IdKelompok) {
  return !dalamBatas(ukuranEfektif(toko, ke) + 1) || !dalamBatas(ukuranEfektif(toko, asal) - 1);
}

function useOrang(param: Record<string, string>) {
  const toko = useToko();
  let orang: Orang;
  try { orang = cariOrang(param.orang); } catch { orang = cariOrang("rani"); }
  const asal = kelompokDari(orang.id) ?? idKelompok(param.id, "paralayang");
  return { toko, orang, asal };
}

function KartuOrang({ orang, judul, info, chip }: { orang: Orang; judul: string; info?: string; chip?: ReactNode }) {
  return (
    <section className={s.kartu} aria-label="Orang yang dipindah">
      <AvatarInisial orang={orang} />
      <span className={s.teks}>
        <span className={teks.title}>{judul}</span>
        {info ? <span className={`${teks.bodyS} ${s.redup}`}>{info}</span> : null}
      </span>
      {chip}
    </section>
  );
}

function SheetPindah({ terbuka, onTutup, orang, asal, ke, tukar }: { terbuka: boolean; onTutup: () => void; orang: Orang; asal: IdKelompok; ke: IdKelompok; tukar?: Orang }) {
  const router = useRouter();
  const toko = useToko();
  const p = orang.panggilan;
  const jalankan = () => {
    const batal = pindahkan(orang.id, ke, tukar?.id);
    tampilToast(`Dipindahkan. ${p} sekarang di ${toko.nama[ke]}.`, batal);
    onTutup();
    router.push(app(`${RP.kelompok}/${asal}`));
  };
  return (
    <Sheet
      terbuka={terbuka}
      onTutup={onTutup}
      judul={`Pindahkan ${p}?`}
      varian="konfirmasi"
      aksi={
        <>
          <Tombol penuh onClick={jalankan}>Pindahkan</Tombol>
          <Tombol varian="quiet" penuh onClick={onTutup}>Batal</Tombol>
        </>
      }
    >
      <p className={`${teks.bodyM} ${s.redup}`}>
        {p} dari {toko.nama[asal]} ke {toko.nama[ke]}.{tukar ? ` ${tukar.panggilan} ikut pindah ke ${toko.nama[asal]}.` : ""}
      </p>
    </Sheet>
  );
}

/** 20382: pilih kelompok tujuan. */
export function PindahTujuan({ param }: PropsLayar) {
  const router = useRouter();
  const { toko, orang, asal } = useOrang(param);
  const [ke, setKe] = useState<IdKelompok | null>(null);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const p = orang.panggilan;
  const nAsal = toko.anggota[asal].length;

  const lanjut = () => {
    if (!ke) return;
    if (perluTukar(toko, asal, ke)) router.push(app(`${RP.kelompok}/${asal}/pindah/${orang.id}/tukar/${ke}`));
    else setKonfirmasi(true);
  };

  return (
    <>
      <TopBar judul={`Pindahkan ${p}`} kembaliKe={app(`${RP.kelompok}/${asal}`)} />
      <div className={s.isi}>
        <KartuOrang orang={orang} judul={namaTampil(orang)} info={`${orang.departemen} · sekarang di ${toko.nama[asal]}`} />
        <h2 className={s.subjudul} id="pindah-ke">Pindah ke</h2>
        <ul className={s.daftar} role="radiogroup" aria-labelledby="pindah-ke">
          {KELOMPOK.filter((k) => k.id !== asal).map((k) => {
            const n = toko.anggota[k.id].length;
            const aman = dalamBatas(ukuranEfektif(toko, k.id) + 1);
            const dipilih = ke === k.id;
            return (
              <li key={k.id}>
                <button type="button" role="radio" aria-checked={dipilih} className={s.barisKelompok} onClick={() => setKe(k.id)}>
                  <LencanaKelompok kelompok={{ ...k, nama: toko.nama[k.id] }} />
                  <span className={s.teks}>
                    <span className={teks.title}>{toko.nama[k.id]}</span>
                    <span className={`${teks.bodyS} ${s.redup}`}>Sekarang {n} orang</span>
                  </span>
                  <ChipUkuran aman={aman}>jadi {n + 1}</ChipUkuran>
                  <Ikon nama={dipilih ? "check" : "caret-right"} className={dipilih ? s.centang : s.panah} />
                </button>
              </li>
            );
          })}
        </ul>
        {ke && !perluTukar(toko, asal, ke) ? (
          <p className={s.kotak} role="status">
            {toko.nama[asal]} jadi {nAsal - 1} orang. {toko.nama[ke]} jadi {toko.anggota[ke].length + 1} orang. Keduanya masih di {BATAS}.
          </p>
        ) : null}
        <Tombol penuh disabled={!ke} onClick={lanjut}>Lanjut</Tombol>
      </div>
      {ke ? <SheetPindah terbuka={konfirmasi} onTutup={() => setKonfirmasi(false)} orang={orang} asal={asal} ke={ke} /> : null}
    </>
  );
}

/** 20464 dan 20522: tujuan di luar 9 sampai 11, tukar dengan satu anggota tujuan. */
export function PindahTukar({ param, awal }: PropsLayar & { awal?: "konfirmasi" }) {
  const { toko, orang, asal } = useOrang(param);
  const ke = idKelompok(param.ke, "coban-rondo");
  const p = orang.panggilan;
  const pimpinanSaya = isPimpinan(orang);
  const calon = toko.anggota[ke].map(cariOrang).sort((a, b) => Number(isPimpinan(a) !== pimpinanSaya) - Number(isPimpinan(b) !== pimpinanSaya));
  const [tukar, setTukar] = useState<string | null>(calon[0]?.id ?? null);
  const [sheet, setSheet] = useState<"tukar" | "tanpa" | null>(awal === "konfirmasi" ? "tukar" : null);
  const dipilih = calon.find((o) => o.id === tukar);

  const efektifKe = ukuranEfektif(toko, ke);
  const nAsal = toko.anggota[asal].length;
  const keLuar = !dalamBatas(efektifKe + 1);
  const peringatan = keLuar
    ? `${toko.nama[ke]} jadi ${efektifKe + 1} orang, di luar ${BATAS}. Tukar dengan satu anggota supaya ukuran tetap.`
    : `${toko.nama[asal]} jadi ${nAsal - 1} orang, di luar ${BATAS}. Tukar dengan satu anggota supaya ukuran tetap.`;

  return (
    <>
      <TopBar judul={`Pindahkan ${p}`} kembaliKe={app(`${RP.kelompok}/${asal}/pindah/${orang.id}`)} />
      <div className={s.isi}>
        <KartuOrang
          orang={orang}
          judul={`${p} dari ${toko.nama[asal]} ke ${toko.nama[ke]}`}
          chip={<Chip nada="peringatan">{keLuar ? `${toko.nama[ke]} jadi ${efektifKe + 1}` : `${toko.nama[asal]} jadi ${nAsal - 1}`}</Chip>}
        />
        <p className={s.peringatan} role="status"><Ikon nama="warning-circle" />{peringatan}</p>
        <h2 className={s.subjudul} id="tukar-dengan">Tukar dengan</h2>
        <ul className={s.pilihan} role="radiogroup" aria-labelledby="tukar-dengan">
          {calon.map((o) => (
            <li key={o.id}>
              <button type="button" role="radio" aria-checked={tukar === o.id} className={s.opsi} onClick={() => setTukar(o.id)}>
                <AvatarInisial orang={o} kecil />
                <span className={s.teks}>
                  <span className={teks.title}>{namaTampil(o)}</span>
                  <span className={`${teks.bodyS} ${s.redup}`}>{isPimpinan(o) ? `${o.departemen} · ${o.jabatan}` : o.departemen}</span>
                </span>
                <TandaRadio />
              </button>
            </li>
          ))}
        </ul>
        {dipilih && isPimpinan(dipilih) === pimpinanSaya ? (
          <p className={teks.bodyS}>
            {dipilih.panggilan} {pimpinanSaya ? "pimpinan" : "bukan pimpinan"}, sama seperti {p}. Sebaran pimpinan tetap rata.
          </p>
        ) : null}
        <p className={teks.bodyS}>{toko.nama[ke]} tetap {efektifKe} orang. {toko.nama[asal]} tetap {nAsal} orang.</p>
        <div className={s.aksi}>
          <Tombol penuh disabled={!dipilih} onClick={() => setSheet("tukar")}>Lanjut</Tombol>
          <Tombol varian="quiet" penuh onClick={() => setSheet("tanpa")}>Pindahkan tanpa tukar</Tombol>
        </div>
      </div>
      <SheetPindah terbuka={sheet !== null} onTutup={() => setSheet(null)} orang={orang} asal={asal} ke={ke} tukar={sheet === "tukar" ? dipilih : undefined} />
    </>
  );
}

export const PindahKonfirmasi = (p: PropsLayar) => <PindahTukar {...p} awal="konfirmasi" />;
