"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { PENGUMUMAN_PANITIA, BERANDA_PANITIA, type PengumumanTerkirim } from "../../../data/peran";
import { KELOMPOK, PANITIA, PESERTA, anggotaKelompok, cariOrang } from "../../../data/orang";
import type { IdKelompok } from "../../../data/types";
import { useDemo } from "../../../shell/Demo";
import { teks } from "../../../theme/Tema";
import { Avatar, Ikon, Sheet, Switch, Tombol, useToast } from "../../../ui";
import { app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { RP } from "../bersama/rute-peran";
import {
  DEPARTEMEN_DESAIN, HANYA_LONCENG, ORANG_PILIHAN, PILIHAN_PENERIMA, PILIHAN_SAMPAI, URUTAN_KELOMPOK,
  hitungJangkauan, kalimatJangkauan, keteranganPilihan, type Jangkauan, type ModePenerima, type Pilihan,
} from "./data-lokal";
import { Lembar } from "./Lembar";
import s from "./pengumuman.module.css";

/*
 * Pengumuman panitia, halaman 29 Alat panitia. Satu komponen untuk semua keadaan frame:
 * 50193 kosong, 50279 Departemen tertentu, 54981 Kelompok tertentu + pratinjau, 50374/55221/55081 sheet pilih,
 * 50509 konfirmasi, 50589 terkirim, 50668 galat kirim, 50767 daftar terkirim, 50820 detail, 50863 hapus,
 * 50901 offline, 50991 memuat. Tidak ada yang disimpan; semua di state lokal.
 */

export type AwalPengumuman =
  | "kosong" | "departemen" | "kelompok" | "pilih-orang" | "pilih-kelompok" | "pilih-departemen"
  | "konfirmasi" | "terkirim" | "galat" | "daftar" | "detail" | "hapus" | "offline" | "memuat";

type Lembaran = null | "orang" | "kelompok" | "departemen" | "konfirmasi" | "hasil" | "lihat" | "tanpa" | "detail" | "hapus";

const P = PENGUMUMAN_PANITIA;
const BATAS_JUDUL = P.batasJudul;
const BATAS_ISI = P.batasIsi;
const PESAN_OFFLINE = "Tidak ada koneksi. Coba lagi saat sinyal kembali.";

const KOSONG: Pilihan = { mode: "semua", departemen: [], kelompok: [], orang: [] };
const CONTOH_DEP: Pilihan = { mode: "departemen", departemen: ["finance", "it"], kelompok: [], orang: [] };
const CONTOH_KEL: Pilihan = { mode: "kelompok", departemen: [], kelompok: [...P.contoh.kelompok.kelompok], orang: [] };
const CONTOH_ORANG: Pilihan = { mode: "orang", departemen: [], kelompok: [], orang: ["rani", "bagas", "laras"] };

type Awal = { judul: string; isi: string; pilihan: Pilihan; sematkan: boolean; pratinjau: boolean; lembar: Lembaran; draf: Pilihan };

function keadaanAwal(awal: AwalPengumuman): Awal {
  const terisi = { judul: P.contoh.judul, isi: P.contoh.isi };
  const kosong = { judul: "", isi: "" };
  switch (awal) {
    case "departemen":
    case "galat":
      return { ...terisi, pilihan: CONTOH_DEP, sematkan: true, pratinjau: false, lembar: null, draf: CONTOH_DEP };
    case "konfirmasi":
      return { ...terisi, pilihan: CONTOH_DEP, sematkan: true, pratinjau: false, lembar: "konfirmasi", draf: CONTOH_DEP };
    case "kelompok":
      return { ...terisi, pilihan: CONTOH_KEL, sematkan: true, pratinjau: true, lembar: null, draf: CONTOH_KEL };
    case "pilih-orang":
      return { ...terisi, pilihan: CONTOH_ORANG, sematkan: false, pratinjau: false, lembar: "orang", draf: CONTOH_ORANG };
    case "pilih-kelompok":
      return { ...terisi, pilihan: CONTOH_ORANG, sematkan: false, pratinjau: false, lembar: "kelompok", draf: { ...CONTOH_ORANG, kelompok: [...CONTOH_KEL.kelompok] } };
    case "pilih-departemen":
      return { ...terisi, pilihan: CONTOH_ORANG, sematkan: false, pratinjau: false, lembar: "departemen", draf: { ...CONTOH_ORANG, departemen: [...CONTOH_DEP.departemen] } };
    case "offline":
      return { ...terisi, pilihan: KOSONG, sematkan: false, pratinjau: false, lembar: null, draf: KOSONG };
    case "detail":
      return { ...kosong, pilihan: KOSONG, sematkan: false, pratinjau: false, lembar: "detail", draf: KOSONG };
    case "hapus":
      return { ...kosong, pilihan: KOSONG, sematkan: false, pratinjau: false, lembar: "hapus", draf: KOSONG };
    case "terkirim":
      return { ...kosong, pilihan: KOSONG, sematkan: false, pratinjau: false, lembar: "hasil", draf: KOSONG };
    default:
      return { ...kosong, pilihan: KOSONG, sematkan: false, pratinjau: false, lembar: null, draf: KOSONG };
  }
}

/** Hasil kirim contoh 50589: 21 orang, 19 perangkat, 2 tanpa perangkat (Finance dan IT). */
const HASIL_CONTOH: Jangkauan = hitungJangkauan(CONTOH_DEP);

const toggle = <T,>(daftar: T[], x: T) => (daftar.includes(x) ? daftar.filter((y) => y !== x) : [...daftar, x]);

function Bilah({ kembaliKe }: { kembaliKe: string }) {
  return (
    <div className={s.bilah}>
      <Link href={kembaliKe} aria-label="Kembali" className={s.kembali}><Ikon nama="caret-left" /></Link>
      <h1 className={s.judulLayar}>Pengumuman baru</h1>
    </div>
  );
}

function Hitung({ n, batas, id }: { n: number; batas: number; id: string }) {
  return <span id={id} className={s.hitung} aria-live="polite">{n}/{batas}</span>;
}

/** Baris centang di sheet pilih (kotak 24 radius 12, primary saat dipilih). */
function Centang({ aktif }: { aktif: boolean }) {
  return <span className={s.centang} data-aktif={aktif} aria-hidden>{aktif ? <Ikon nama="check" ukuran={16} /> : null}</span>;
}

function DaftarTerkirim({ daftar, onBuka }: { daftar: PengumumanTerkirim[]; onBuka: (i: number) => void }) {
  return (
    <section className={s.terkirim} aria-labelledby="judul-terkirim">
      <h2 id="judul-terkirim" className={s.judul18}>Terkirim</h2>
      {daftar.length === 0 ? (
        <p className={s.teks2}>Belum ada pengumuman terkirim.</p>
      ) : (
        <ul className={s.kartuDaftar}>
          {daftar.map((p, i) => (
            <li key={`${p.judul}-${p.waktu}-${i}`}>
              <button type="button" className={s.barisTerkirim} onClick={() => onBuka(i)}>
                <span className={s.barisTeks}>
                  <span className={teks.title}>{p.judul}</span>
                  <span className={s.teks2}>dikirim {cariOrang(p.pengirim).panggilan} · {p.waktu}</span>
                  <span className={s.teks2}>Terkirim ke {p.perangkat} perangkat · gagal {p.gagal} · tanpa perangkat {p.tanpaPerangkat}</span>
                </span>
                {p.tersemat ? <span className={s.chip}>Tersemat</span> : null}
                <Ikon nama="caret-right" className={s.panah} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Pengumuman({ awal = "kosong" }: Partial<PropsLayar> & { awal?: AwalPengumuman }) {
  const mula = useMemo(() => keadaanAwal(awal), [awal]);
  const { jam } = useDemo();
  const toast = useToast();
  const idJudul = useId();
  const idIsi = useId();
  const idSampai = useId();
  const offline = awal === "offline";
  const hanyaDaftar = awal === "daftar" || awal === "detail" || awal === "hapus";

  const [judul, setJudul] = useState(mula.judul);
  const [isi, setIsi] = useState(mula.isi);
  const [pilihan, setPilihan] = useState<Pilihan>(mula.pilihan);
  const [draf, setDraf] = useState<Pilihan>(mula.draf);
  const [sematkan, setSematkan] = useState(mula.sematkan);
  const [sampai, setSampai] = useState("kam-7");
  const [pratinjau, setPratinjau] = useState(mula.pratinjau);
  const [lembar, setLembar] = useState<Lembaran>(mula.lembar);
  const [cari, setCari] = useState("");
  const [hanyaLonceng, setHanyaLonceng] = useState(false);
  const [mengirim, setMengirim] = useState(false);
  const [hasil, setHasil] = useState<Jangkauan>(HASIL_CONTOH);
  const [daftar, setDaftar] = useState<PengumumanTerkirim[]>(() => P.terkirim.map((p) => ({ ...p })));
  const [detail, setDetail] = useState(0);
  const gagalSekali = useRef(awal === "galat");
  const sudahToast = useRef(false);

  const jangkauan = useMemo(() => hitungJangkauan(pilihan), [pilihan]);
  const jangkauanDraf = useMemo(() => hitungJangkauan(draf), [draf]);
  const tutup = useCallback(() => setLembar(null), []);

  // 50668: layar galat dibuka dengan toast galat yang sudah tampil.
  useEffect(() => {
    if (awal === "galat" && !sudahToast.current) {
      sudahToast.current = true;
      toast(PESAN_OFFLINE, "galat");
    }
  }, [awal, toast]);

  if (awal === "memuat") {
    return (
      <div className={s.layar}>
        <Bilah kembaliKe={app(RP.hub)} />
        <div className={s.memuat} role="status" aria-label="Memuat pengumuman">
          {[56, 140, 160, 48, 48].map((t, i) => <div key={i} className={s.blok} style={{ height: t }} />)}
        </div>
      </div>
    );
  }

  const sah = judul.trim().length > 0 && isi.trim().length > 0 && jangkauan.orang > 0;
  const pilihanSampai = PILIHAN_SAMPAI.find((x) => x.nilai === sampai) ?? PILIHAN_SAMPAI[1];

  const pilihMode = (mode: ModePenerima) => {
    if (mode === "semua" || mode === "panitia") {
      setPilihan({ ...pilihan, mode });
      return;
    }
    setDraf({ ...pilihan, mode });
    setCari("");
    setHanyaLonceng(false);
    setLembar(mode);
  };

  const selesaiPilih = () => {
    if (lembar !== "orang" && lembar !== "kelompok" && lembar !== "departemen") return;
    setPilihan({ ...draf, mode: lembar });
    setLembar(null);
  };

  const kirimTes = () => {
    if (offline) { toast(PESAN_OFFLINE, "galat"); return; }
    setPratinjau(true);
  };

  const kirim = () => {
    setLembar(null);
    if (offline || gagalSekali.current) {
      gagalSekali.current = false;
      toast(PESAN_OFFLINE, "galat");
      return;
    }
    setMengirim(true);
    const j = jangkauan;
    setDaftar((d) => [{ judul: judul.trim(), isi: isi.trim(), pengirim: BERANDA_PANITIA.orang, waktu: jam, tersemat: sematkan, perangkat: j.notifikasi, gagal: 0, tanpaPerangkat: j.lonceng }, ...d]);
    setHasil(j);
    setJudul("");
    setIsi("");
    setPilihan(KOSONG);
    setSematkan(false);
    setPratinjau(false);
    setMengirim(false);
    setLembar("hasil");
  };

  const item = daftar[detail];

  /* ---------- isi sheet pilih ---------- */

  const sheetOrang = () => {
    const q = cari.trim().toLowerCase();
    const terlihat = ORANG_PILIHAN.filter((o) => (!hanyaLonceng || HANYA_LONCENG.includes(o.id)) && (!q || o.nama.toLowerCase().includes(q) || (o.departemen ?? "").toLowerCase().includes(q)));
    return (
      <Lembar
        terbuka={lembar === "orang"}
        onTutup={tutup}
        judul="Pilih penerima"
        subjudul="Hanya orang yang Main WAM-nya menyala."
        aksi={<Tombol penuh disabled={draf.orang.length === 0} onClick={selesaiPilih}>{draf.orang.length ? `Selesai · ${draf.orang.length} dipilih` : "Selesai"}</Tombol>}
      >
        <label className={s.cari}>
          <Ikon nama="magnifying-glass" className={s.ikon2} />
          <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama atau departemen" aria-label="Cari nama atau departemen" />
        </label>
        <div className={s.ringkas}>
          <span className={teks.titleS}>{draf.orang.length} dipilih</span>
          <button type="button" className={s.tautan} onClick={() => setDraf({ ...draf, orang: [] })}>Kosongkan</button>
        </div>
        <div className={s.chipBaris}>
          {draf.orang.map((id) => (
            <button key={id} type="button" className={s.chipTombol} aria-label={`Hapus ${cariOrang(id).panggilan} dari pilihan`} onClick={() => setDraf({ ...draf, orang: draf.orang.filter((x) => x !== id) })}>
              <span className={s.chip}>{cariOrang(id).panggilan}</span>
            </button>
          ))}
          <button type="button" className={s.chipTombol} aria-pressed={hanyaLonceng} onClick={() => setHanyaLonceng(!hanyaLonceng)}>
            <span className={s.chip} data-tekan={hanyaLonceng}>Hanya lonceng</span>
          </button>
        </div>
        <ul className={s.kartuDaftar} aria-label="Daftar orang">
          {terlihat.map((o) => {
            const aktif = draf.orang.includes(o.id);
            return (
              <li key={o.id}>
                <button type="button" role="checkbox" aria-checked={aktif} className={s.barisOrang} onClick={() => setDraf({ ...draf, orang: toggle(draf.orang, o.id) })}>
                  <Centang aktif={aktif} />
                  <Avatar inisial={o.inisial} nama={o.panggilan} />
                  <span className={s.barisTeks}>
                    <span className={teks.title}>{o.panggilan}</span>
                    <span className={s.teks2}>{o.departemen ?? ""}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Lembar>
    );
  };

  const sheetKelompok = () => (
    <Lembar
      terbuka={lembar === "kelompok"}
      onTutup={tutup}
      judul="Pilih kelompok"
      subjudul="Semua anggota kelompok yang dipilih ikut menerima."
      aksi={<Tombol penuh disabled={draf.kelompok.length === 0} onClick={selesaiPilih}>{draf.kelompok.length ? `Selesai  ·  ${draf.kelompok.length} dipilih` : "Selesai"}</Tombol>}
    >
      <div className={s.ringkas}>
        <span className={teks.titleS}>{draf.kelompok.length} dipilih  ·  {hitungJangkauan({ ...draf, mode: "kelompok" }).orang} orang</span>
        <button type="button" className={s.tautan} onClick={() => setDraf({ ...draf, kelompok: [] })}>Kosongkan</button>
      </div>
      <ul className={s.kartuDaftar} aria-label="Daftar kelompok">
        {URUTAN_KELOMPOK.map((id) => {
          const k = KELOMPOK.find((x) => x.id === id)!;
          const aktif = draf.kelompok.includes(id);
          return (
            <li key={id}>
              <button type="button" role="checkbox" aria-checked={aktif} className={s.barisPilih} onClick={() => setDraf({ ...draf, kelompok: toggle<IdKelompok>(draf.kelompok, id) })}>
                <Centang aktif={aktif} />
                <span className={s.barisTeks}>
                  <span className={teks.title}>{k.nama}</span>
                  <span className={s.teks2}>{anggotaKelompok(id).length} orang</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Lembar>
  );

  const sheetDepartemen = () => (
    <Lembar
      terbuka={lembar === "departemen"}
      onTutup={tutup}
      judul="Pilih departemen"
      subjudul="Semua anggota departemen yang dipilih ikut menerima."
      aksi={<Tombol penuh disabled={draf.departemen.length === 0} onClick={selesaiPilih}>{draf.departemen.length ? `Selesai  ·  ${draf.departemen.length} dipilih` : "Selesai"}</Tombol>}
    >
      <div className={s.ringkas}>
        <span className={teks.titleS}>{draf.departemen.length} dipilih  ·  {hitungJangkauan({ ...draf, mode: "departemen" }).orang} orang</span>
        <button type="button" className={s.tautan} onClick={() => setDraf({ ...draf, departemen: [] })}>Kosongkan</button>
      </div>
      <ul className={s.kartuDaftar} aria-label="Daftar departemen">
        {DEPARTEMEN_DESAIN.map((d) => {
          const aktif = draf.departemen.includes(d.id);
          return (
            <li key={d.id}>
              <button type="button" role="checkbox" aria-checked={aktif} className={s.barisPilih} onClick={() => setDraf({ ...draf, departemen: toggle(draf.departemen, d.id) })}>
                <Centang aktif={aktif} />
                <span className={s.barisTeks}>
                  <span className={teks.title}>{d.nama}</span>
                  <span className={s.teks2}>{d.orang} orang</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Lembar>
  );

  /** Daftar orang untuk "Lihat siapa" dan "Lihat siapa yang tanpa perangkat". */
  const barisLihat = (): { id: string; judul: string; info: string }[] => {
    const orang = (ids: string[]) => ids.map((id) => { const o = cariOrang(id); return { id, judul: o.panggilan, info: o.departemen ?? "" }; });
    if (lembar === "tanpa") return orang(hasil.tanpaPerangkat);
    if (pilihan.mode === "semua") return orang(PESERTA.map((o) => o.id));
    if (pilihan.mode === "panitia") return orang(PANITIA.map((o) => o.id));
    if (pilihan.mode === "orang") return orang(pilihan.orang);
    if (pilihan.mode === "kelompok") return orang(pilihan.kelompok.flatMap((k) => anggotaKelompok(k).map((o) => o.id)));
    return DEPARTEMEN_DESAIN.filter((d) => pilihan.departemen.includes(d.id)).map((d) => ({ id: d.id, judul: d.nama, info: `${d.orang} orang` }));
  };

  const formulir = (
    <>
      {offline ? (
        <div className={s.bannerOffline} role="status">
          <Ikon nama="wifi-slash" className={s.ikonPeringatan} />
          <p className={teks.bodyS}>Tidak ada koneksi. Pengumuman bisa dikirim saat sinyal kembali.</p>
        </div>
      ) : null}

      <div className={s.isian}>
        <label htmlFor={idJudul} className={s.label}>Judul</label>
        <div className={s.kotak}>
          <input id={idJudul} className={s.masukan} value={judul} maxLength={BATAS_JUDUL} placeholder="Judul pengumuman" aria-describedby={`${idJudul}-n`} onChange={(e) => setJudul(e.target.value)} />
          <Hitung n={judul.length} batas={BATAS_JUDUL} id={`${idJudul}-n`} />
        </div>
      </div>

      <div className={s.isian}>
        <label htmlFor={idIsi} className={s.label}>Isi</label>
        <div className={`${s.kotak} ${s.kotakIsi}`}>
          <textarea id={idIsi} className={s.masukan} value={isi} maxLength={BATAS_ISI} rows={2} placeholder="Tulis isi pengumuman" aria-describedby={`${idIsi}-n`} onChange={(e) => setIsi(e.target.value)} />
          <Hitung n={isi.length} batas={BATAS_ISI} id={`${idIsi}-n`} />
        </div>
      </div>

      <div className={s.penerima}>
        <p className={s.label} id="label-penerima">Penerima</p>
        <div className={s.kartu} role="radiogroup" aria-labelledby="label-penerima">
          {PILIHAN_PENERIMA.map((x) => {
            const aktif = pilihan.mode === x.mode;
            const info = aktif || x.mode === "semua" ? (x.mode === "semua" ? `${PESERTA.length} orang` : keteranganPilihan(pilihan, jangkauan)) : null;
            return (
              <button key={x.mode} type="button" role="radio" aria-checked={aktif} className={s.barisRadio} onClick={() => pilihMode(x.mode)}>
                <span className={s.radio} data-aktif={aktif} aria-hidden><span /></span>
                <span className={s.barisTeks}>
                  <span className={teks.title}>{x.label}</span>
                  {info ? <span className={s.teks2}>{info}</span> : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={s.jangkauan}>
        <p className={s.teks2}>{kalimatJangkauan(pilihan, jangkauan)}</p>
        <button type="button" className={s.tautan} onClick={() => setLembar("lihat")}>Lihat siapa</button>
      </div>

      <div className={s.kartu}>
        <div className={s.barisSemat}>
          <Ikon nama="map-pin" />
          <span className={`${teks.title} ${s.isiFleks}`}>Sematkan di Beranda</span>
          <Switch nyala={sematkan} onUbah={setSematkan} label="Sematkan di Beranda" />
        </div>
      </div>

      {sematkan ? (
        <div className={s.isian}>
          <label htmlFor={idSampai} className={s.label}>Sampai</label>
          <div className={`${s.kotak} ${s.kotakSampai}`}>
            <Ikon nama="calendar-blank" />
            <span className={teks.bodyM}>{pilihanSampai.label}</span>
            <select id={idSampai} className={s.pilihTanggal} value={sampai} onChange={(e) => setSampai(e.target.value)} aria-describedby={`${idSampai}-p`}>
              {PILIHAN_SAMPAI.map((x) => <option key={x.nilai} value={x.nilai}>{x.label}</option>)}
            </select>
          </div>
          <p id={`${idSampai}-p`} className={s.teks2}>{pilihanSampai.petunjuk}</p>
        </div>
      ) : null}

      {pratinjau ? (
        <section className={s.pratinjau} aria-labelledby="judul-pratinjau">
          <h2 id="judul-pratinjau" className={`${teks.kicker} ${s.redup}`}>Pratinjau notifikasi</h2>
          <div className={s.notif}>
            <div className={s.notifAtas}>
              <Ikon nama="bell" className={s.ikonPrimary} />
              <span className={`${teks.label} ${s.redup} ${s.isiFleks}`}>WAM 2026</span>
              <span className={`${teks.label} ${s.redup}`}>sekarang</span>
            </div>
            <p className={teks.title}>{judul || "Judul pengumuman"}</p>
            <p className={s.teks2}>{isi || "Tulis isi pengumuman"}</p>
          </div>
        </section>
      ) : null}

      <div className={s.tes}>
        <Tombol varian="quiet" penuh onClick={kirimTes}>Kirim tes ke saya</Tombol>
        <p className={s.teks2}>Tes hanya masuk ke HP-mu, tanpa membuat pengumuman.</p>
      </div>

      <Tombol penuh disabled={!sah} memuat={mengirim} onClick={() => setLembar("konfirmasi")}>Kirim</Tombol>

      <DaftarTerkirim daftar={daftar} onBuka={(i) => { setDetail(i); setLembar("detail"); }} />
    </>
  );

  return (
    <div className={s.layar}>
      <Bilah kembaliKe={hanyaDaftar ? app(RP.pengumuman) : app(RP.hub)} />
      {hanyaDaftar ? <DaftarTerkirim daftar={daftar} onBuka={(i) => { setDetail(i); setLembar("detail"); }} /> : formulir}

      {sheetOrang()}
      {sheetKelompok()}
      {sheetDepartemen()}

      <Sheet
        terbuka={lembar === "konfirmasi"}
        onTutup={tutup}
        judul={`Kirim ke ${jangkauan.orang} orang?`}
        varian="konfirmasi"
        aksi={<>
          <Tombol varian="danger" penuh onClick={kirim}>Kirim</Tombol>
          <Tombol varian="quiet" penuh onClick={tutup}>Batal</Tombol>
        </>}
      >
        <p className={`${teks.bodyM} ${s.redup}`}>Tidak bisa ditarik setelah terkirim. {jangkauan.notifikasi} dengan notifikasi HP aktif, {jangkauan.lonceng} hanya di lonceng.</p>
      </Sheet>

      <Lembar
        terbuka={lembar === "hasil"}
        onTutup={tutup}
        judul={P.hasil.judul}
        aksi={<>
          {hasil.lonceng > 0 ? <Tombol varian="secondary" penuh onClick={() => setLembar("tanpa")}>Lihat siapa yang tanpa perangkat</Tombol> : null}
          <Tombol penuh onClick={tutup}>Selesai</Tombol>
        </>}
      >
        <p className={teks.title}>Masuk ke lonceng {hasil.orang} orang.</p>
        <p className={`${teks.bodyM} ${s.redup}`}>Terkirim ke {hasil.notifikasi} perangkat · gagal 0 · tanpa perangkat {hasil.lonceng}</p>
        <div className={s.info} role="note">
          <Ikon nama="info" />
          <p className={teks.bodyS}>{P.hasil.catatan}</p>
        </div>
      </Lembar>

      <Lembar
        terbuka={lembar === "lihat" || lembar === "tanpa"}
        onTutup={tutup}
        judul={lembar === "tanpa" ? `Tanpa perangkat · ${hasil.lonceng} orang` : `Menjangkau ${jangkauan.orang} orang`}
      >
        <ul className={s.kartuDaftar}>
          {barisLihat().map((b) => (
            <li key={b.id} className={s.barisLihat}>
              <span className={teks.title}>{b.judul}</span>
              <span className={s.teks2}>{b.info}</span>
            </li>
          ))}
        </ul>
      </Lembar>

      {item ? (
        <Lembar
          terbuka={lembar === "detail"}
          onTutup={tutup}
          judul={item.judul}
          subjudul={`dikirim ${cariOrang(item.pengirim).panggilan} · ${item.waktu}`}
          aksi={<>
            {item.tersemat ? (
              <Tombol varian="secondary" penuh onClick={() => { setDaftar((d) => d.map((x, i) => (i === detail ? { ...x, tersemat: false } : x))); tutup(); }}>Lepas dari Beranda</Tombol>
            ) : null}
            <Tombol varian="danger" penuh onClick={() => setLembar("hapus")}>Hapus</Tombol>
          </>}
        >
          {item.isi ? <p className={teks.bodyM}>{item.isi}</p> : null}
          <p className={s.teks2}>Terkirim ke {item.perangkat} perangkat · gagal {item.gagal} · tanpa perangkat {item.tanpaPerangkat}</p>
        </Lembar>
      ) : null}

      <Sheet
        terbuka={lembar === "hapus" && Boolean(item)}
        onTutup={tutup}
        judul="Hapus pengumuman ini?"
        varian="konfirmasi"
        aksi={<>
          <Tombol varian="danger" penuh onClick={() => { setDaftar((d) => d.filter((_, i) => i !== detail)); setDetail(0); tutup(); }}>Hapus pengumuman</Tombol>
          <Tombol varian="quiet" penuh onClick={tutup}>Batal</Tombol>
        </>}
      >
        <p className={`${teks.bodyM} ${s.redup}`}>Hilang dari lonceng semua orang. Notifikasi yang sudah muncul di HP tetap ada.</p>
      </Sheet>
    </div>
  );
}

/* Pembungkus varian untuk registri (satu per frame). */
export const PengumumanKosong = () => <Pengumuman awal="kosong" />;
export const PengumumanDepartemen = () => <Pengumuman awal="departemen" />;
export const PengumumanKelompok = () => <Pengumuman awal="kelompok" />;
export const PengumumanPilihOrang = () => <Pengumuman awal="pilih-orang" />;
export const PengumumanPilihKelompok = () => <Pengumuman awal="pilih-kelompok" />;
export const PengumumanPilihDepartemen = () => <Pengumuman awal="pilih-departemen" />;
export const PengumumanKonfirmasi = () => <Pengumuman awal="konfirmasi" />;
export const PengumumanTerkirimHasil = () => <Pengumuman awal="terkirim" />;
export const PengumumanGalat = () => <Pengumuman awal="galat" />;
export const PengumumanDaftar = () => <Pengumuman awal="daftar" />;
export const PengumumanDetail = () => <Pengumuman awal="detail" />;
export const PengumumanHapus = () => <Pengumuman awal="hapus" />;
export const PengumumanOffline = () => <Pengumuman awal="offline" />;
export const PengumumanMemuat = () => <Pengumuman awal="memuat" />;
