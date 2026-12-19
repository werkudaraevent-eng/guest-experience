"use client";

import { useMemo, useState } from "react";
import type { JenisSesi, NomorHari } from "../../../data/types";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, Tombol } from "../../../ui";
import { Dialog, HalamanKelola, IkonAksi, TAB_ISI_ACARA, gayaAdmin as k, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { BarisSaklar, Isian, LaciLebar, gabung } from "./Bagian";
import { CONTOH_IMPOR, JENIS_SESI, RUNDOWN_AWAL, TAB_HARI, TEKS_RUNDOWN, type SesiAdmin, type StatusSesiAdmin } from "./data-lokal";
import { FormSesi, jamDari, menit } from "./FormSesi";
import s from "./isi-acara.module.css";

/*
 * Isi acara → Rundown (desain 34): Sesi per hari 60150, Tambah sesi 60400, Ubah jam dan kabari 60785,
 * Impor dari Excel 61090, Geser jam 61414, Ceklis persiapan 61743. Semua di memori.
 */

const urutkan = (a: SesiAdmin, b: SesiAdmin) => {
  const ma = menit(a.mulai);
  const mb = menit(b.mulai);
  if (ma !== null && mb !== null && ma !== mb) return ma - mb;
  return a.urutan - b.urutan;
};

/** Sesi bentrok tempat: hari sama, tempat sama, jam bertumpuk (selesai kosong dihitung 30 menit). */
function cariBentrok(daftar: SesiAdmin[]): Set<string> {
  const hasil = new Set<string>();
  const rentang = (x: SesiAdmin) => {
    const a = menit(x.mulai);
    if (a === null) return null;
    const b = x.selesai ? menit(x.selesai) : null;
    return [a, b ?? a + 30] as const;
  };
  for (let i = 0; i < daftar.length; i++) {
    for (let j = i + 1; j < daftar.length; j++) {
      const x = daftar[i];
      const y = daftar[j];
      if (x.hari !== y.hari || x.status === "Batal" || y.status === "Batal") continue;
      if (!x.tempat.trim() || x.tempat.trim().toLowerCase() !== y.tempat.trim().toLowerCase()) continue;
      const rx = rentang(x);
      const ry = rentang(y);
      if (rx && ry && rx[0] < ry[1] && ry[0] < rx[1]) { hasil.add(x.id); hasil.add(y.id); }
    }
  }
  return hasil;
}

const CHIP_STATUS: Record<StatusSesiAdmin, "sukses" | "peringatan" | "bahaya"> = { Terbit: "sukses", Draf: "peringatan", Batal: "bahaya" };

/* ---------- Impor ---------- */

type BarisImpor = { no: number; hari: string; mulai: string; selesai: string; judul: string; tempat: string; jenis: JenisSesi; status: StatusSesiAdmin; galat?: string };

const KOLOM_BAWAAN = ["hari", "mulai", "selesai", "judul", "tempat", "jenis", "dresscode", "yang dibawa", "konsumsi", "absen", "wajib", "modul", "kontak", "status"];

function bacaTempelan(teksTempel: string): BarisImpor[] {
  const baris = teksTempel.split(/\r?\n/).filter((b) => b.trim());
  if (baris.length === 0) return [];
  const pisah = (b: string) => b.split("\t").map((x) => x.trim());
  const pertama = pisah(baris[0]).map((x) => x.toLowerCase());
  const adaJudul = pertama.includes("judul") && pertama.includes("hari");
  const kolom = adaJudul ? pertama : KOLOM_BAWAAN;
  const isiBaris = adaJudul ? baris.slice(1) : baris;
  return isiBaris.map((b, i) => {
    const sel = pisah(b);
    const ambil = (nama: string) => sel[kolom.indexOf(nama)] ?? "";
    const hariTeks = ambil("hari");
    const hari = /^persiapan$/i.test(hariTeks) ? "0" : hariTeks.replace(/[^0-9]/g, "");
    const judul = ambil("judul");
    const jenisTeks = ambil("jenis");
    const jenis = (JENIS_SESI.find((j) => j.toLowerCase() === jenisTeks.toLowerCase()) ??
      (/makan|sarapan|rehat/i.test(judul) ? "Makan" : "Sesi")) as JenisSesi;
    const status: StatusSesiAdmin = /^terbit$/i.test(ambil("status")) ? "Terbit" : "Draf";
    const mulai = ambil("mulai");
    const selesai = ambil("selesai");
    let galat: string | undefined;
    if (!["0", "1", "2", "3", "4"].includes(hari)) galat = "Hari salah";
    else if (!judul) galat = "Judul kosong";
    else if (hari !== "0" && !mulai) galat = "Jam kosong";
    else if (hari !== "0" && menit(mulai) === null) galat = "Jam salah";
    else if (selesai && hari !== "0" && (menit(selesai) === null || (menit(selesai) ?? 0) <= (menit(mulai) ?? 0))) galat = "Jam selesai salah";
    return { no: i + 1, hari: hari || hariTeks, mulai, selesai, judul, tempat: ambil("tempat"), jenis, status, galat };
  });
}

function LaciImpor({ terbuka, awal, onTutup, onSimpan }: { terbuka: boolean; awal: string; onTutup: () => void; onSimpan: (sesi: SesiAdmin[]) => void }) {
  const [tempel, setTempel] = useState(awal);
  // Isi ulang saat laci dibuka atau sumbernya berganti: disesuaikan saat render, bukan di efek.
  const [lalu, setLalu] = useState({ terbuka: false, awal });
  if (lalu.terbuka !== terbuka || lalu.awal !== awal) {
    setLalu({ terbuka, awal });
    if (terbuka) setTempel(awal);
  }
  const hasil = useMemo(() => bacaTempelan(tempel), [tempel]);
  const salah = hasil.filter((b) => b.galat).length;

  function simpan() {
    onSimpan(hasil.map((b, i) => ({
      id: `impor-${Date.now()}-${i}`, hari: Number(b.hari) as NomorHari, mulai: b.mulai, selesai: b.selesai || undefined, judul: b.judul, tempat: b.tempat,
      jenis: b.jenis, status: b.status, absen: false, wajib: false, opsional: false, urutan: 0, ceklis: [], riwayat: [],
    })));
  }

  return (
    <LaciLebar
      terbuka={terbuka}
      onTutup={onTutup}
      lebar={760}
      judul="Impor rundown"
      keterangan={TEKS_RUNDOWN.imporKeterangan}
      kaki={
        <>
          <Tombol varian="secondary" onClick={onTutup}>Batal</Tombol>
          <Tombol onClick={simpan} disabled={hasil.length === 0 || salah > 0}>{`Simpan ${hasil.length} sesi`}</Tombol>
        </>
      }
    >
      <Isian label="Tempel dari Excel" nilai={tempel} onUbah={setTempel} multibaris bantuan={TEKS_RUNDOWN.imporBantu} placeholder="Tempel sel di sini" />
      {hasil.length > 0 ? (
        <>
          {salah > 0 ? (
            <p className={s.imporGalat} role="alert"><Ikon nama="warning-circle" ukuran={20} />{TEKS_RUNDOWN.imporGalat(salah, hasil.length)}</p>
          ) : (
            <p className={s.imporSiap} role="status">{`${hasil.length} baris siap disimpan.`}</p>
          )}
          <div style={{ overflowX: "auto" }}>
            <table className={s.imporPratinjau}>
              <thead>
                <tr><th scope="col">Baris</th><th scope="col">Hari</th><th scope="col">Jam</th><th scope="col">Judul</th><th scope="col">Tempat</th><th scope="col">Jenis</th><th scope="col">Hasil</th></tr>
              </thead>
              <tbody>
                {hasil.map((b) => (
                  <tr key={b.no}>
                    <td>{b.no}</td>
                    <td>{b.hari === "0" ? "Persiapan" : b.hari}</td>
                    <td>{b.mulai ? `${b.mulai}${b.selesai ? `-${b.selesai}` : ""}` : "-"}</td>
                    <td>{b.judul || "-"}</td>
                    <td>{b.tempat || "-"}</td>
                    <td>{b.jenis}</td>
                    <td>{b.galat ? <Chip nada="bahaya">{b.galat}</Chip> : <Chip nada="sukses">Siap</Chip>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </LaciLebar>
  );
}

/* ---------- Geser jam ---------- */

/** Id unik untuk salinan sesi; dipanggil dari tombol Salin, bukan saat render. */
const idSalinan = () => `salin-${Date.now()}`;

const PILIHAN_GESER = [-60, -30, -15, 15, 30, 60];
const labelGeser = (m: number) => `${m < 0 ? "−" : "+"}${Math.abs(m) === 60 ? "1 jam" : `${Math.abs(m)} menit`}`;

function LaciGeser({ terbuka, hari, sesiHari, pilihAwal, onTutup, onGeser }: {
  terbuka: boolean; hari: string; sesiHari: SesiAdmin[]; pilihAwal: string[]; onTutup: () => void; onGeser: (ids: string[], geser: number, kabari: boolean) => void;
}) {
  const [teksMenit, setTeksMenit] = useState("30");
  const [pilih, setPilih] = useState<string[]>(pilihAwal);
  const [kabari, setKabari] = useState(true);
  // Isi ulang saat laci dibuka atau sumbernya berganti: disesuaikan saat render, bukan di efek.
  const [lalu, setLalu] = useState({ terbuka: false, pilihAwal });
  if (lalu.terbuka !== terbuka || lalu.pilihAwal !== pilihAwal) {
    setLalu({ terbuka, pilihAwal });
    if (terbuka) { setPilih(pilihAwal); setTeksMenit("30"); setKabari(true); }
  }

  const geser = Number(teksMenit.replace("−", "-"));
  const geserSah = Number.isFinite(geser) && geser !== 0 && Math.abs(geser) <= 720;
  const terbitIkut = sesiHari.filter((x) => pilih.includes(x.id) && x.status === "Terbit").length;
  const bisaGeser = sesiHari.filter((x) => menit(x.mulai) !== null);

  const baru = (jam?: string) => (jam && menit(jam) !== null ? jamDari((menit(jam) as number) + (geserSah ? geser : 0)) : jam);
  const rentang = (a?: string, b?: string) => (b ? `${a} sampai ${b}` : `${a}`);

  return (
    <LaciLebar
      terbuka={terbuka}
      onTutup={onTutup}
      lebar={480}
      judul="Geser jam"
      keterangan={hari}
      kaki={
        <>
          <Tombol varian="secondary" onClick={onTutup}>Batal</Tombol>
          <Tombol disabled={!geserSah || pilih.length === 0} onClick={() => onGeser(pilih, geser, kabari)}>{`Geser ${pilih.length} sesi`}</Tombol>
        </>
      }
    >
      <div className={s.geserChip} role="group" aria-label="Geser cepat">
        {PILIHAN_GESER.map((m) => <Chip key={m} terpilih={geser === m} onClick={() => setTeksMenit(String(m))}>{labelGeser(m)}</Chip>)}
      </div>
      <Isian
        label="Atau tulis menit"
        nilai={teksMenit}
        onUbah={(v) => setTeksMenit(v.replace(/[^0-9-]/g, ""))}
        akhiran="menit"
        inputMode="numeric"
        bantuan={TEKS_RUNDOWN.geserBantu}
        galat={teksMenit && !geserSah ? "Tulis menit selain 0, paling banyak 720" : undefined}
      />
      <div className={s.geserKepala}>
        <span className={teks.title}>{`Sesi (${pilih.length} dipilih)`}</span>
        <button type="button" className={s.tombolTeks} onClick={() => setPilih(bisaGeser.map((x) => x.id))}>Semua</button>
        <button type="button" className={s.tombolTeks} onClick={() => setPilih([])}>Kosongkan</button>
      </div>
      <div>
        {bisaGeser.map((x, i) => {
          const dipilih = pilih.includes(x.id);
          return (
            <div key={x.id} className={s.geserSesi}>
              <label>
                <input type="checkbox" className={s.centang} checked={dipilih} onChange={() => setPilih((p) => (dipilih ? p.filter((id) => id !== x.id) : [...p, x.id]))} />
                <span className={s.geserTeks}>
                  <span className={teks.title}>{x.judul}</span>
                  <span className={gabung(teks.bodyS, k.redup)}>
                    {dipilih && geserSah
                      ? `${rentang(baru(x.mulai), baru(x.selesai))} · tadinya ${rentang(x.mulai, x.selesai)}`
                      : `${rentang(x.mulai, x.selesai)} · tetap`}
                  </span>
                </span>
              </label>
              <button type="button" className={gabung(s.tombolTeks, s.tombolTeksKecil)} onClick={() => setPilih(bisaGeser.slice(i).map((y) => y.id))} aria-label={`Pilih ${x.judul} dan sesi sesudahnya`}>
                Dari sini
              </button>
            </div>
          );
        })}
      </div>
      <BarisSaklar judul={TEKS_RUNDOWN.kabariJudul} keterangan={`${terbitIkut} sesi terbit ikut bergeser. Satu notifikasi ke semua peserta.`} nyala={kabari} onUbah={setKabari} />
    </LaciLebar>
  );
}

/* ---------- Layar Rundown ---------- */

type Laci = { jenis: "tambah" } | { jenis: "ubah"; id: string; asal?: SesiAdmin; isiAwal?: Partial<SesiAdmin> } | { jenis: "impor"; awal: string } | { jenis: "geser"; pilih: string[] } | null;

export function Rundown() {
  const keadaan = useKeadaanDemo();
  const [tos, tampilkanTos] = useTos();
  const [daftar, setDaftar] = useState<SesiAdmin[]>(RUNDOWN_AWAL);
  const [hari, setHari] = useState("1");
  const [laci, setLaci] = useState<Laci>(null);
  const [hapusId, setHapusId] = useState<string | null>(null);

  const [keadaanLalu, setKeadaanLalu] = useState<string | null>(null);
  if (keadaan !== keadaanLalu) {
    setKeadaanLalu(keadaan);
    if (keadaan === "tambah") setLaci({ jenis: "tambah" });
    if (keadaan === "ubah") {
      const asal = RUNDOWN_AWAL.find((x) => x.id === "a1-welcome");
      setLaci({ jenis: "ubah", id: "a1-welcome", asal: asal ? { ...asal, mulai: "18.15" } : undefined });
    }
    if (keadaan === "ceklis") setLaci({ jenis: "ubah", id: "a1-kereta" });
    if (keadaan === "impor") setLaci({ jenis: "impor", awal: CONTOH_IMPOR });
    if (keadaan === "geser") setLaci({ jenis: "geser", pilih: ["a1-opening", "a1-gratitude", "a1-closing"] });
  }

  const bentrok = useMemo(() => cariBentrok(daftar), [daftar]);
  const sesiHari = useMemo(() => daftar.filter((x) => String(x.hari) === hari).sort(urutkan), [daftar, hari]);
  const jumlahHari = (n: string) => daftar.filter((x) => String(x.hari) === n).length;
  const terbit = sesiHari.filter((x) => x.status === "Terbit").length;
  const draf = sesiHari.filter((x) => x.status === "Draf").length;
  const batal = sesiHari.filter((x) => x.status === "Batal").length;
  const adaBentrok = sesiHari.some((x) => bentrok.has(x.id));
  const labelHari = TAB_HARI.find((h) => h.nilai === hari)?.label ?? "";

  const sesiUbah = laci?.jenis === "ubah" ? daftar.find((x) => x.id === laci.id) ?? null : null;

  function simpanSesi(baru: SesiAdmin, kabari: boolean) {
    const ada = daftar.some((x) => x.id === baru.id);
    setDaftar((d) => (ada ? d.map((x) => (x.id === baru.id ? baru : x)) : [...d, baru]));
    setLaci(null);
    setHari(String(baru.hari));
    tampilkanTos(ada ? (kabari ? "Sesi tersimpan. Peserta dikabari." : "Sesi tersimpan.") : `${baru.judul} ditambahkan sebagai ${baru.status.toLowerCase()}.`);
  }

  function salin(x: SesiAdmin) {
    const salinan: SesiAdmin = { ...x, id: idSalinan(), judul: `${x.judul} (salinan)`, status: "Draf", riwayat: [], labelDiubah: undefined, urutan: x.urutan + 1 };
    setDaftar((d) => [...d, salinan]);
    tampilkanTos(`${x.judul} disalin sebagai draf.`);
  }

  function hapus() {
    const x = daftar.find((y) => y.id === hapusId);
    setDaftar((d) => d.filter((y) => y.id !== hapusId));
    setHapusId(null);
    if (x) tampilkanTos(`${x.judul} dihapus.`);
  }

  function geser(ids: string[], m: number, kabari: boolean) {
    const ubahJam = (jam?: string) => (jam && menit(jam) !== null ? jamDari((menit(jam) as number) + m) : jam);
    setDaftar((d) => d.map((x) => (ids.includes(x.id) ? { ...x, mulai: ubahJam(x.mulai) as string, selesai: ubahJam(x.selesai) } : x)));
    setLaci(null);
    tampilkanTos(`${ids.length} sesi digeser ${labelGeser(m)}${kabari ? ". Peserta dikabari." : "."}`);
  }

  function impor(sesiBaru: SesiAdmin[]) {
    setDaftar((d) => [...d, ...sesiBaru]);
    setLaci(null);
    if (sesiBaru[0]) setHari(String(sesiBaru[0].hari));
    tampilkanTos(`${sesiBaru.length} sesi diimpor.`);
  }

  const ringkas = [`${sesiHari.length} sesi`, `${terbit} terbit`, `${draf} draf`, ...(batal ? [`${batal} batal`] : [])].join(" · ");

  return (
    <HalamanKelola
      remah={["WAM", "Untuk peserta", "Isi acara", "Rundown"]}
      judul="Rundown"
      keterangan={TEKS_RUNDOWN.keterangan}
      aksi={
        <>
          <Tombol varian="secondary" onClick={() => setLaci({ jenis: "impor", awal: "" })}>Impor</Tombol>
          <Tombol onClick={() => setLaci({ jenis: "tambah" })}>Tambah sesi</Tombol>
        </>
      }
      tab={TAB_ISI_ACARA}
    >
      <div className={s.hariBaris}>
        <div className={s.hariTab} role="tablist" aria-label="Hari">
          {TAB_HARI.map((h) => (
            <button key={h.nilai} type="button" role="tab" aria-selected={hari === h.nilai} className={s.hariItem} onClick={() => setHari(h.nilai)}>
              {h.hari === 0 ? `Persiapan (${jumlahHari("0")})` : h.label}
            </button>
          ))}
        </div>
        <Tombol varian="secondary" onClick={() => setLaci({ jenis: "geser", pilih: [] })} disabled={hari === "0"}>Geser jam</Tombol>
      </div>

      <div className={s.ringkas}>
        <p className={gabung(teks.bodyS, k.redup)}>{ringkas}</p>
        {adaBentrok ? <Chip nada="bahaya">{TEKS_RUNDOWN.bentrok}</Chip> : null}
      </div>

      {sesiHari.length === 0 ? (
        <div className={k.kartu}>
          <p className={teks.title}>Belum ada sesi di {labelHari}</p>
          <p className={gabung(teks.bodyS, k.redup)}>Tambah sesi satu per satu, atau impor dari Excel.</p>
          <div><Tombol onClick={() => setLaci({ jenis: "tambah" })}>Tambah sesi</Tombol></div>
        </div>
      ) : (
        <ol className={s.daftarSesi} aria-label={`Sesi ${labelHari}`} style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {sesiHari.map((x) => (
            <li key={x.id} className={s.barisSesi}>
              <div className={s.jamSesi}>
                <span className={teks.title}>{x.mulai}</span>
                {x.selesai ? <span className={gabung(teks.bodyS, k.redup)}>{x.selesai}</span> : null}
              </div>
              <span className={gabung(s.titikSesi, x.status === "Draf" && s.titikDraf, x.status === "Batal" && s.titikBatal)} aria-hidden />
              <div className={s.kartuSesi}>
                <div className={s.kartuSesiTeks}>
                  <span className={gabung(teks.title, x.status === "Batal" && s.coret)}>{x.judul}</span>
                  {x.tempat ? <span className={s.tempatSesi}><Ikon nama="map-pin" ukuran={16} />{x.tempat}</span> : null}
                  {x.dresscode ? <span className={gabung(teks.bodyS, k.redup)}>Dresscode · {x.dresscode}</span> : null}
                  <div className={s.penanda}>
                    <Chip nada={CHIP_STATUS[x.status]}>{x.status}</Chip>
                    {x.jenis === "Perjalanan" || x.jenis === "Makan" || x.jenis === "Game" ? <Chip>{x.jenis}</Chip> : null}
                    {x.absen || x.wajib ? <Chip>Absen</Chip> : null}
                    {x.wajib ? <span className={s.chipWajib}>Wajib</span> : null}
                    {x.opsional ? <Chip>Opsional</Chip> : null}
                    {x.modul ? <Chip>{x.modul}</Chip> : null}
                    {x.ceklis.length > 0 ? <Chip>{`Ceklis ${x.ceklis.length}`}</Chip> : null}
                    {bentrok.has(x.id) ? <Chip nada="bahaya">Bentrok tempat</Chip> : null}
                    {x.labelDiubah ? <Chip nada="peringatan">{x.labelDiubah}</Chip> : null}
                  </div>
                </div>
                <div className={s.aksiSesi}>
                  <IkonAksi ikon="pencil-simple" label={`Ubah ${x.judul}`} onClick={() => setLaci({ jenis: "ubah", id: x.id })} />
                  <IkonAksi ikon="plus-square" label={`Salin ${x.judul}`} onClick={() => salin(x)} />
                  <IkonAksi ikon="trash" label={`Hapus ${x.judul}`} onClick={() => setHapusId(x.id)} />
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      <FormSesi
        terbuka={laci?.jenis === "tambah" || (laci?.jenis === "ubah" && sesiUbah !== null)}
        sesi={laci?.jenis === "ubah" ? sesiUbah : null}
        asal={laci?.jenis === "ubah" ? laci.asal : undefined}
        hariAwal={Number(hari) as NomorHari}
        onTutup={() => setLaci(null)}
        onSimpan={simpanSesi}
      />
      <LaciImpor terbuka={laci?.jenis === "impor"} awal={laci?.jenis === "impor" ? laci.awal : ""} onTutup={() => setLaci(null)} onSimpan={impor} />
      <LaciGeser
        terbuka={laci?.jenis === "geser"}
        hari={labelHari}
        sesiHari={sesiHari}
        pilihAwal={laci?.jenis === "geser" ? laci.pilih : []}
        onTutup={() => setLaci(null)}
        onGeser={geser}
      />
      <Dialog
        terbuka={hapusId !== null}
        onTutup={() => setHapusId(null)}
        judul="Hapus sesi?"
        kaki={
          <>
            <Tombol varian="secondary" onClick={() => setHapusId(null)}>Batal</Tombol>
            <Tombol varian="danger" onClick={hapus}>Hapus sesi</Tombol>
          </>
        }
      >
        <p>{`${daftar.find((x) => x.id === hapusId)?.judul ?? "Sesi ini"} hilang dari Agenda peserta. Foto Momen yang bertag sesi ini tetap ada.`}</p>
      </Dialog>
      {tos}
    </HalamanKelola>
  );
}
