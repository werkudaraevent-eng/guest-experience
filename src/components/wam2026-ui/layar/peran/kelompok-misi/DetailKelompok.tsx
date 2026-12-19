"use client";

import { useEffect, useState } from "react";
import { KELOMPOK, cariOrang, isPimpinan } from "../../../data/orang";
import type { IdKelompok } from "../../../data/types";
import { teks } from "../../../theme/Tema";
import { Ikon, LencanaKelompok, Tombol, TombolTautan, TopBar } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { AvatarInisial, BarisOrang, ChipUkuran, SheetTutup, TandaRadio, ToastBatalkan, dalamBatas, useKelompok } from "./bersama";
import { namaTampil } from "./data-lokal";
import { aturKoordinator, gantiNama, kelompokDari, pindahkan, tampilToast, useToko } from "./toko";
import s from "./km.module.css";

/*
 * Panitia · Kelompok · Detail (19990) dan keadaannya, halaman 18:
 * Ganti nama sheet (20106), Ganti nama galat (20242), Atur koordinator (20705), Dipindahkan toast Batalkan (20592).
 */

type Awal = "ganti-nama" | "ganti-nama-galat" | "koordinator" | "dipindahkan";
const MAKS_NAMA = 40;

const idSah = (id: string | undefined): IdKelompok => (KELOMPOK.some((k) => k.id === id) ? (id as IdKelompok) : "paralayang");

function SheetGantiNama({ id, terbuka, onTutup, awalNilai }: { id: IdKelompok; terbuka: boolean; onTutup: () => void; awalNilai: string }) {
  const toko = useToko();
  const [nilai, setNilai] = useState(awalNilai);
  // Isi ulang saat laci dibuka atau sumbernya berganti: disesuaikan saat render, bukan di efek.
  const [lalu, setLalu] = useState({ terbuka: false, awalNilai });
  if (lalu.terbuka !== terbuka || lalu.awalNilai !== awalNilai) {
    setLalu({ terbuka, awalNilai });
    if (terbuka) setNilai(awalNilai);
  }
  const bersih = nilai.trim();
  const dipakai = KELOMPOK.some((k) => k.id !== id && toko.nama[k.id].toLowerCase() === bersih.toLowerCase());
  const bisa = bersih.length > 0 && !dipakai;
  const simpan = () => {
    if (!bisa) return;
    gantiNama(id, bersih);
    onTutup();
  };
  return (
    <SheetTutup
      terbuka={terbuka}
      onTutup={onTutup}
      judul="Ganti nama kelompok"
      aksi={
        <>
          <Tombol penuh disabled={!bisa} onClick={simpan}>Simpan</Tombol>
          <Tombol varian="quiet" penuh onClick={onTutup}>Batal</Tombol>
        </>
      }
    >
      <form className={s.sheetIsi} onSubmit={(e) => { e.preventDefault(); simpan(); }}>
        <label className={s.label} htmlFor="nama-kelompok">Nama kelompok</label>
        <input
          id="nama-kelompok"
          className={s.medan}
          value={nilai}
          maxLength={MAKS_NAMA}
          onChange={(e) => setNilai(e.target.value)}
          aria-invalid={dipakai || undefined}
          aria-describedby="nama-kelompok-bantu"
          autoComplete="off"
        />
        {dipakai ? <p className={s.galat} role="alert"><Ikon nama="warning" ukuran={16} />Nama sudah dipakai</p> : null}
        <p className={s.medanBaris} id="nama-kelompok-bantu">
          <span>Harus beda dari kelompok lain.</span>
          <span>{nilai.length} dari {MAKS_NAMA}</span>
        </p>
      </form>
    </SheetTutup>
  );
}

function SheetKoordinator({ id, terbuka, onTutup, awalPilih }: { id: IdKelompok; terbuka: boolean; onTutup: () => void; awalPilih: string | null }) {
  const toko = useToko();
  const kelompok = useKelompok(id);
  const [pilih, setPilih] = useState<string | null>(awalPilih);
  // Isi ulang saat laci dibuka atau sumbernya berganti: disesuaikan saat render, bukan di efek.
  const [lalu, setLalu] = useState({ terbuka: false, awalPilih });
  if (lalu.terbuka !== terbuka || lalu.awalPilih !== awalPilih) {
    setLalu({ terbuka, awalPilih });
    if (terbuka) setPilih(awalPilih);
  }
  return (
    <SheetTutup
      terbuka={terbuka}
      onTutup={onTutup}
      judul={`Koordinator ${kelompok.nama}`}
      aksi={
        <Tombol penuh disabled={!pilih} onClick={() => { if (pilih) { aturKoordinator(id, pilih); onTutup(); } }}>Simpan koordinator</Tombol>
      }
    >
      <p className={s.sheetKet}>Pilih satu anggota. Satu kelompok punya satu koordinator.</p>
      <ul className={s.pilihan} role="radiogroup" aria-label={`Koordinator ${kelompok.nama}`}>
        {toko.anggota[id].map((oid) => {
          const o = cariOrang(oid);
          return (
            <li key={oid}>
              <button type="button" role="radio" aria-checked={pilih === oid} className={s.opsi} onClick={() => setPilih(oid)}>
                <AvatarInisial orang={o} kecil />
                <span className={s.teks}>
                  <span className={teks.title}>{namaTampil(o)}</span>
                  <span className={`${teks.bodyS} ${s.redup}`}>{isPimpinan(o) ? `${o.departemen} · ${o.jabatan}` : o.departemen}</span>
                </span>
                <TandaRadio />
              </button>
            </li>
          );
        })}
      </ul>
    </SheetTutup>
  );
}

export function DetailKelompok({ param, awal }: PropsLayar & { awal?: Awal }) {
  const id = idSah(param.id);
  const toko = useToko();
  const kelompok = useKelompok(id);
  const anggota = toko.anggota[id].map(cariOrang);
  const pimpinan = anggota.filter(isPimpinan).length;
  const koordinator = toko.koordinator[id];
  const [sheet, setSheet] = useState<"nama" | "koordinator" | null>(awal === "koordinator" ? "koordinator" : awal?.startsWith("ganti-nama") ? "nama" : null);

  // Frame 20592: Rani baru dipindah ke Coban Rondo, toast dengan Batalkan.
  useEffect(() => {
    if (awal !== "dipindahkan" || kelompokDari("rani") !== "paralayang") return;
    const batal = pindahkan("rani", "coban-rondo");
    tampilToast(`Dipindahkan. Rani sekarang di ${toko.nama["coban-rondo"]}.`, batal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [awal]);

  return (
    <>
      <TopBar judul={kelompok.nama} kembaliKe={app(RP.kelompok)} />
      <div className={s.isi}>
        <section className={s.ringkasan} aria-label="Ringkasan kelompok">
          <LencanaKelompok kelompok={kelompok} ukuran={56} />
          <span className={s.teks}>
            <span className={teks.heading2}>{kelompok.nama}</span>
            <span className={`${teks.bodyS} ${s.redup}`}>Kelompok {kelompok.nomor} · {pimpinan} pimpinan</span>
          </span>
          <ChipUkuran aman={dalamBatas(anggota.length)}>{anggota.length} orang</ChipUkuran>
        </section>

        <section className={s.kartu} aria-label="Koordinator">
          <span className={s.teks}>
            <span className={s.labelKecil}>Koordinator</span>
            <span className={teks.bodyM}>{koordinator ? namaTampil(cariOrang(koordinator)) : "Belum ada koordinator"}</span>
          </span>
          <Tombol varian="quiet" onClick={() => setSheet("koordinator")}>Atur koordinator</Tombol>
        </section>

        <Tombol varian="secondary" penuh onClick={() => setSheet("nama")}>Ganti nama</Tombol>

        <h2 className={s.subjudul}>Anggota</h2>
        <ul className={s.tabel}>
          {anggota.map((o) => (
            <li key={o.id}>
              <BarisOrang
                orang={o}
                bawah={o.catatan ? <span className={`${teks.bodyS} ${s.status}`}><Ikon nama="calendar-check" ukuran={16} />{o.catatan}</span> : null}
                kanan={<TombolTautan varian="quiet" href={app(`${RP.kelompok}/${id}/pindah/${o.id}`)} aria-label={`Pindahkan ${namaTampil(o)}`}>Pindahkan</TombolTautan>}
              />
            </li>
          ))}
        </ul>
      </div>

      <SheetGantiNama id={id} terbuka={sheet === "nama"} onTutup={() => setSheet(null)} awalNilai={awal === "ganti-nama-galat" ? "Tugu" : kelompok.nama} />
      <SheetKoordinator id={id} terbuka={sheet === "koordinator"} onTutup={() => setSheet(null)} awalPilih={koordinator ?? (awal === "koordinator" ? "bagas" : null)} />
      <ToastBatalkan />
    </>
  );
}

export const DetailGantiNama = (p: PropsLayar) => <DetailKelompok {...p} awal="ganti-nama" />;
export const DetailGantiNamaGalat = (p: PropsLayar) => <DetailKelompok {...p} awal="ganti-nama-galat" />;
export const DetailKoordinator = (p: PropsLayar) => <DetailKelompok {...p} awal="koordinator" />;
export const DetailDipindahkan = (p: PropsLayar) => <DetailKelompok {...p} awal="dipindahkan" />;
