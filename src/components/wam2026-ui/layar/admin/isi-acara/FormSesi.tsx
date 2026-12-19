"use client";

import { useState } from "react";
import { PANITIA } from "../../../data/orang";
import type { JenisSesi, NomorHari } from "../../../data/types";
import { teks } from "../../../theme/Tema";
import { Ikon, Tombol } from "../../../ui";
import { IkonAksi, Pilihan, gayaAdmin as k } from "../bersama/Kerangka";
import { BarisSaklar, Isian, LabelBagian, LaciLebar, gabung } from "./Bagian";
import {
  BATAS_JUDUL_SESI, JENIS_SESI, PILIHAN_DENAH, PILIHAN_MODUL, STATUS_SESI, TAB_HARI, TEKS_RUNDOWN,
  type ButirCeklisAdmin, type SesiAdmin, type StatusSesiAdmin,
} from "./data-lokal";
import s from "./isi-acara.module.css";

/*
 * Laci Tambah sesi (60400) dan Ubah sesi (60785 Ubah jam dan kabari, 61743 Ceklis persiapan).
 * Validasi di sini; tidak ada yang dikirim ke mana pun.
 */

export const menit = (jam: string): number | null => {
  const m = /^(\d{1,2})[.:](\d{2})$/.exec(jam.trim());
  if (!m) return null;
  const j = Number(m[1]);
  const mn = Number(m[2]);
  if (j > 23 || mn > 59) return null;
  return j * 60 + mn;
};
export const jamDari = (m: number): string => {
  const x = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, "0")}.${String(x % 60).padStart(2, "0")}`;
};

type Isi = {
  judul: string; jenis: JenisSesi; hari: string; mulai: string; selesai: string; status: StatusSesiAdmin;
  tempat: string; denah: string; dresscode: string; konsumsi: string; bawa: string; keterangan: string; kontak: string;
  absen: boolean; wajib: boolean; opsional: boolean; modul: string; urutan: string; ceklis: ButirCeklisAdmin[];
};

const KOSONG: Isi = {
  judul: "", jenis: "Sesi", hari: "1", mulai: "08.00", selesai: "", status: "Draf", tempat: "", denah: "Tanpa denah",
  dresscode: "", konsumsi: "", bawa: "", keterangan: "", kontak: "", absen: false, wajib: false, opsional: false, modul: "Tidak ada", urutan: "0", ceklis: [],
};

const dariSesi = (x: SesiAdmin): Isi => ({
  judul: x.judul, jenis: x.jenis, hari: String(x.hari), mulai: x.mulai, selesai: x.selesai ?? "", status: x.status, tempat: x.tempat,
  denah: x.denah ?? "Tanpa denah", dresscode: x.dresscode ?? "", konsumsi: x.konsumsi ?? "", bawa: x.bawa ?? "", keterangan: x.keterangan ?? "",
  kontak: x.kontak ?? "", absen: x.absen, wajib: x.wajib, opsional: x.opsional, modul: x.modul ?? "Tidak ada", urutan: String(x.urutan), ceklis: x.ceklis,
});

const FOTO_CONTOH = "/dev/wam2026-ui/kv-shaping-tomorrow.jpg";

type Props = {
  terbuka: boolean;
  /** Tanpa sesi: Tambah sesi. Dengan sesi: Ubah sesi. */
  sesi: SesiAdmin | null;
  /** Nilai tersimpan sebelum diubah, untuk kotak Perubahan jadwal (bawaan: sesi itu sendiri). */
  asal?: SesiAdmin | null;
  /** Isi awal laci Ubah (keadaan demo 60785: Mulai 18.15 jadi 18.30). */
  isiAwal?: Partial<SesiAdmin>;
  hariAwal: NomorHari;
  onTutup: () => void;
  onSimpan: (sesi: SesiAdmin, kabari: boolean) => void;
};

export function FormSesi({ terbuka, sesi, asal, isiAwal, hariAwal, onTutup, onSimpan }: Props) {
  const ubah = sesi !== null;
  const [isi, setIsi] = useState<Isi>(KOSONG);
  const [kabari, setKabari] = useState(true);
  const [coba, setCoba] = useState(false);

  // Isi ulang saat laci dibuka atau sumbernya berganti: disesuaikan saat render, bukan di efek.
  const [lalu, setLalu] = useState({ terbuka: false, sesi, isiAwal, hariAwal });
  if (lalu.terbuka !== terbuka || lalu.sesi !== sesi || lalu.isiAwal !== isiAwal || lalu.hariAwal !== hariAwal) {
    setLalu({ terbuka, sesi, isiAwal, hariAwal });
    if (terbuka) {
      setIsi(sesi ? dariSesi({ ...sesi, ...isiAwal }) : { ...KOSONG, hari: String(hariAwal), mulai: hariAwal === 0 ? "" : "08.00" });
      setKabari(true);
      setCoba(false);
    }
  }

  const set = <K extends keyof Isi>(kunci: K, nilai: Isi[K]) => setIsi((x) => ({ ...x, [kunci]: nilai }));

  const persiapan = isi.hari === "0";
  const galatJudul = !isi.judul.trim() ? "Tulis judul sesi" : undefined;
  const galatMulai = persiapan ? (!isi.mulai.trim() ? "Tulis tanggal, mis. 2 Jan" : undefined) : menit(isi.mulai) === null ? "Tulis jam seperti 08.00" : undefined;
  const galatSelesai = (() => {
    if (!isi.selesai.trim() || persiapan) return undefined;
    const a = menit(isi.mulai);
    const b = menit(isi.selesai);
    if (b === null) return "Tulis jam seperti 10.00";
    if (a !== null && b <= a) return "Selesai harus setelah mulai";
    return undefined;
  })();
  const adaGalat = Boolean(galatJudul || galatMulai || galatSelesai);

  const pembanding = asal ?? sesi;
  const perubahan: string[] = [];
  if (ubah && pembanding) {
    if (pembanding.mulai !== isi.mulai) perubahan.push(`Mulai: ${pembanding.mulai} jadi ${isi.mulai || "kosong"}`);
    if ((pembanding.selesai ?? "") !== isi.selesai) perubahan.push(`Selesai: ${pembanding.selesai || "kosong"} jadi ${isi.selesai || "kosong"}`);
    if (String(pembanding.hari) !== isi.hari) perubahan.push(`Hari: ${TAB_HARI.find((h) => h.nilai === String(pembanding.hari))?.label} jadi ${TAB_HARI.find((h) => h.nilai === isi.hari)?.label}`);
  }

  function simpan() {
    setCoba(true);
    if (adaGalat) return;
    const hasil: SesiAdmin = {
      id: sesi?.id ?? `baru-${Date.now()}`,
      hari: Number(isi.hari) as NomorHari,
      mulai: isi.mulai.trim(),
      selesai: isi.selesai.trim() || undefined,
      judul: isi.judul.trim(),
      tempat: isi.tempat.trim(),
      jenis: isi.jenis,
      status: isi.status,
      dresscode: isi.dresscode.trim() || undefined,
      konsumsi: isi.konsumsi.trim() || undefined,
      bawa: isi.bawa.trim() || undefined,
      keterangan: isi.keterangan.trim() || undefined,
      kontak: isi.kontak || undefined,
      denah: isi.denah === "Tanpa denah" ? undefined : isi.denah,
      absen: isi.absen || isi.wajib,
      wajib: isi.wajib,
      opsional: isi.opsional,
      modul: isi.modul === "Tidak ada" ? undefined : isi.modul,
      urutan: Number(isi.urutan) || 0,
      ceklis: isi.ceklis.filter((c) => c.teks.trim()),
      riwayat: sesi?.riwayat ?? [],
      labelDiubah: sesi?.labelDiubah,
    };
    if (ubah && perubahan.length > 0) {
      hasil.riwayat = [`diubah Galih · baru saja · ${kabari ? "dikabarkan ke 60 orang" : "tanpa kabar"}`, ...hasil.riwayat];
      hasil.labelDiubah = "diubah Galih · baru saja";
    }
    onSimpan(hasil, ubah && perubahan.length > 0 && kabari);
  }

  /* Ceklis */
  const ubahButir = (id: string, bagian: Partial<ButirCeklisAdmin>) => set("ceklis", isi.ceklis.map((c) => (c.id === id ? { ...c, ...bagian } : c)));
  const geserButir = (i: number, arah: -1 | 1) => {
    const d = [...isi.ceklis];
    const j = i + arah;
    if (j < 0 || j >= d.length) return;
    [d[i], d[j]] = [d[j], d[i]];
    set("ceklis", d);
  };

  const pilihanHari = TAB_HARI.map((h) => ({ nilai: h.nilai, label: h.label }));
  const pilihanKontak = [{ nilai: "", label: "Tanpa kontak" }, ...PANITIA.map((o) => ({ nilai: o.id, label: o.panggilan }))];

  return (
    <LaciLebar
      terbuka={terbuka}
      onTutup={onTutup}
      judul={ubah ? "Ubah sesi" : "Tambah sesi"}
      keterangan={ubah ? sesi?.judul : TEKS_RUNDOWN.tambahKeterangan}
      kaki={
        <>
          <Tombol varian="secondary" onClick={onTutup}>Batal</Tombol>
          <Tombol onClick={simpan}>{ubah ? "Simpan" : "Tambah sesi"}</Tombol>
        </>
      }
    >
      <form className={s.formKolom} onSubmit={(e) => { e.preventDefault(); simpan(); }} noValidate>
        <LabelBagian>Sesi</LabelBagian>
        <Isian label="Judul" nilai={isi.judul} onUbah={(v) => set("judul", v)} placeholder="mis. Pemaparan departemen" batas={BATAS_JUDUL_SESI} galat={coba ? galatJudul : undefined} />
        <Pilihan label="Jenis" pilihan={JENIS_SESI} value={isi.jenis} onChange={(e) => set("jenis", e.target.value as JenisSesi)} />
        <Pilihan label="Hari" bantuan={TEKS_RUNDOWN.bantuHari} pilihan={pilihanHari} value={isi.hari} onChange={(e) => set("hari", e.target.value)} />
        <div className={k.duaKolom}>
          <Isian label={persiapan ? "Tanggal" : "Mulai"} nilai={isi.mulai} onUbah={(v) => set("mulai", v)} placeholder={persiapan ? "mis. 2 Jan" : "08.00"} inputMode={persiapan ? "text" : "decimal"} galat={coba ? galatMulai : undefined} />
          <Isian label="Selesai (boleh kosong)" nilai={isi.selesai} onUbah={(v) => set("selesai", v)} placeholder="10.00" inputMode="decimal" bantuan={TEKS_RUNDOWN.bantuSelesai} galat={coba ? galatSelesai : undefined} />
        </div>
        <Pilihan label="Status" bantuan={TEKS_RUNDOWN.bantuStatus} pilihan={STATUS_SESI} value={isi.status} onChange={(e) => set("status", e.target.value as StatusSesiAdmin)} />

        {ubah && perubahan.length > 0 ? (
          <>
            <LabelBagian>Perubahan jadwal</LabelBagian>
            <p className={s.kotakPerubahan}>{perubahan.join(". ")}. Tercatat di riwayat dengan nama Anda.</p>
            <BarisSaklar judul={TEKS_RUNDOWN.kabariJudul} keterangan={TEKS_RUNDOWN.kabariTeks} nyala={kabari} onUbah={setKabari} />
          </>
        ) : null}

        <LabelBagian>Tempat</LabelBagian>
        <Isian label="Tempat" nilai={isi.tempat} onUbah={(v) => set("tempat", v)} placeholder="mis. Aula Utama · lantai 1" />
        <Pilihan label="Denah" bantuan={TEKS_RUNDOWN.bantuDenah} pilihan={PILIHAN_DENAH} value={isi.denah} onChange={(e) => set("denah", e.target.value)} />

        <LabelBagian>Untuk peserta</LabelBagian>
        <Isian label="Dresscode" nilai={isi.dresscode} onUbah={(v) => set("dresscode", v)} placeholder="mis. Kaos WAM" />
        <Isian label="Konsumsi" nilai={isi.konsumsi} onUbah={(v) => set("konsumsi", v)} placeholder="mis. 10.00 Rehat · kopi, teh" />
        <Isian label="Yang perlu dibawa" nilai={isi.bawa} onUbah={(v) => set("bawa", v)} placeholder="mis. KTP, laptop dan charger" />
        <Isian label="Keterangan" nilai={isi.keterangan} onUbah={(v) => set("keterangan", v)} multibaris />
        <Pilihan label="Kontak panitia" bantuan={TEKS_RUNDOWN.bantuKontak} pilihan={pilihanKontak} value={isi.kontak} onChange={(e) => set("kontak", e.target.value)} />

        <LabelBagian>Absen dan modul</LabelBagian>
        <BarisSaklar judul={TEKS_RUNDOWN.absenJudul} keterangan={TEKS_RUNDOWN.absenTeks} nyala={isi.absen || isi.wajib} onUbah={(v) => setIsi((x) => ({ ...x, absen: v, wajib: v ? x.wajib : false }))} />
        <BarisSaklar judul={TEKS_RUNDOWN.wajibJudul} keterangan={TEKS_RUNDOWN.wajibTeks} nyala={isi.wajib} onUbah={(v) => setIsi((x) => ({ ...x, wajib: v, absen: v ? true : x.absen }))} />
        <BarisSaklar judul={TEKS_RUNDOWN.opsionalJudul} keterangan={TEKS_RUNDOWN.opsionalTeks} nyala={isi.opsional} onUbah={(v) => set("opsional", v)} />
        <Pilihan label="Modul" bantuan={TEKS_RUNDOWN.bantuModul} pilihan={PILIHAN_MODUL} value={isi.modul} onChange={(e) => set("modul", e.target.value)} />
        <Isian label="Urutan" nilai={isi.urutan} onUbah={(v) => set("urutan", v.replace(/[^0-9]/g, ""))} inputMode="numeric" bantuan={TEKS_RUNDOWN.bantuUrutan} />

        {ubah ? (
          <>
            <LabelBagian>Ceklis persiapan</LabelBagian>
            <p className={gabung(teks.bodyS, k.redup)}>{TEKS_RUNDOWN.ceklisTeks}</p>
            {isi.ceklis.map((c, i) => (
              <div key={c.id} className={s.butirCeklis}>
                {c.foto ? (
                  <button type="button" className={s.butirTambahFoto} onClick={() => ubahButir(c.id, { foto: undefined })} aria-label={`Hapus foto contoh item ${i + 1}`} style={{ padding: 0, border: 0 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={c.foto} alt="" width={64} height={64} className={s.butirFoto} />
                  </button>
                ) : (
                  <button type="button" className={s.butirTambahFoto} onClick={() => ubahButir(c.id, { foto: FOTO_CONTOH })}>
                    <Ikon nama="camera" ukuran={20} />Tambah foto
                  </button>
                )}
                <div className={s.butirIsi}>
                  <Isian label={`Item ${i + 1}`} nilai={c.teks} onUbah={(v) => ubahButir(c.id, { teks: v })} placeholder="mis. Jaket" />
                  <Isian label="Keterangan (boleh kosong)" nilai={c.keterangan} onUbah={(v) => ubahButir(c.id, { keterangan: v })} />
                </div>
                <div className={s.butirAksi}>
                  <IkonAksi ikon="caret-up" label={`Naikkan item ${i + 1}`} onClick={() => geserButir(i, -1)} disabled={i === 0} />
                  <IkonAksi ikon="caret-down" label={`Turunkan item ${i + 1}`} onClick={() => geserButir(i, 1)} disabled={i === isi.ceklis.length - 1} />
                  <IkonAksi ikon="trash" label={`Hapus item ${i + 1}`} onClick={() => set("ceklis", isi.ceklis.filter((x) => x.id !== c.id))} />
                </div>
              </div>
            ))}
            <div className={s.butirKaki}>
              <Tombol varian="secondary" ikon="plus" disabled={isi.ceklis.length >= 30} onClick={() => set("ceklis", [...isi.ceklis, { id: `c-${Date.now()}`, teks: "", keterangan: "" }])}>Tambah item</Tombol>
              <span className={gabung(teks.bodyS, k.redup)}>{isi.ceklis.length} item (paling banyak 30)</span>
            </div>

            {sesi && sesi.riwayat.length > 0 ? (
              <>
                <LabelBagian>Riwayat perubahan</LabelBagian>
                <ul className={s.catatanRiwayat}>
                  {sesi.riwayat.map((r) => <li key={r} className={s.riwayat}>{r}</li>)}
                </ul>
              </>
            ) : null}
          </>
        ) : null}
      </form>
    </LaciLebar>
  );
}
