"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cariOrang } from "../../../data";
import { Banner, Chip, IkonTombol, Ikon, Tombol, useToast, type JenisToast } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { SheetModerasi } from "./SheetModerasi";
import {
  ALASAN, CATATAN_CONTOH, DATA_MODERASI, FOTO_CONTOH, JAM_TINDAKAN, MODERATOR, TEKS_MODERASI, alasanKabar, labelAlasan,
  type DataModerasi, type IdAlasan, type ItemModerasi,
} from "./data-lokal";
import s from "./moderasi.module.css";

/* Moderasi Momen (halaman 29): daftar Dilaporkan dan Disembunyikan, sheet sembunyikan, hapus, dan detail foto. */

type Tab = "dilaporkan" | "disembunyikan";
type JenisSheet = "detail" | "sembunyikan" | "hapus";
type KeadaanSheet = { jenis: JenisSheet; id: string; alasan: IdAlasan | null; catatan: string };

export type AwalModerasi =
  | "dilaporkan" | "ada-komentar" | "komentar-disembunyikan" | "disembunyikan" | "disembunyikan-ada-komentar"
  | "sembunyikan" | "sembunyikan-komentar" | "hapus-foto" | "hapus-komentar" | "detail-foto" | "foto-disembunyikan"
  | "kosong-dilaporkan" | "kosong-disembunyikan" | "memuat" | "offline" | "ditangani-lain";

type Pengaturan = {
  data: DataModerasi;
  tab: Tab;
  sheet?: KeadaanSheet;
  toast?: [string, JenisToast];
  memuat?: boolean;
  offline?: boolean;
};

const D = DATA_MODERASI;
const PENGATURAN: Record<AwalModerasi, Pengaturan> = {
  dilaporkan: { data: D.awal, tab: "dilaporkan" },
  "ada-komentar": { data: D.adaKomentar, tab: "dilaporkan" },
  "komentar-disembunyikan": { data: D.komentarDisembunyikan, tab: "dilaporkan", toast: ["Komentar disembunyikan", "sukses"] },
  disembunyikan: { data: D.awal, tab: "disembunyikan" },
  "disembunyikan-ada-komentar": { data: D.komentarDisembunyikan, tab: "disembunyikan" },
  sembunyikan: { data: D.awal, tab: "dilaporkan", sheet: { jenis: "sembunyikan", id: "foto-rani", alasan: "keberatan", catatan: CATATAN_CONTOH.foto } },
  "sembunyikan-komentar": { data: D.adaKomentar, tab: "dilaporkan", sheet: { jenis: "sembunyikan", id: "komentar-eko", alasan: "keberatan", catatan: CATATAN_CONTOH.komentar } },
  "hapus-foto": { data: D.awal, tab: "disembunyikan", sheet: { jenis: "hapus", id: "foto-laras", alasan: "tidak-pantas", catatan: "" } },
  "hapus-komentar": { data: D.komentarDisembunyikan, tab: "disembunyikan", sheet: { jenis: "hapus", id: "komentar-eko", alasan: "tidak-pantas", catatan: "" } },
  "detail-foto": { data: D.awal, tab: "dilaporkan", sheet: { jenis: "detail", id: "foto-rani", alasan: null, catatan: "" } },
  "foto-disembunyikan": { data: D.fotoDisembunyikan, tab: "dilaporkan", toast: ["Foto disembunyikan", "sukses"] },
  "kosong-dilaporkan": { data: D.kosongDilaporkan, tab: "dilaporkan" },
  "kosong-disembunyikan": { data: D.kosongDisembunyikan, tab: "disembunyikan" },
  memuat: { data: { dilaporkan: [], disembunyikan: [] }, tab: "dilaporkan", memuat: true },
  offline: { data: D.awal, tab: "dilaporkan", offline: true },
  "ditangani-lain": { data: D.awal, tab: "dilaporkan", toast: [TEKS_MODERASI.ditanganiLain, "galat"] },
};

const benda = (i: ItemModerasi) => (i.jenis === "foto" ? "Foto" : "Komentar");
const garisSembunyi = (i: ItemModerasi) => {
  const d = i.disembunyikan;
  if (!d) return "";
  return `Disembunyikan ${d.oleh} · ${d.jam}${d.alasan ? ` · ${labelAlasan(d.alasan)}` : ""}`;
};

/** Potongan foto contoh desain (KV pintu) di kotak 96 x 120 atau 358 x 280. */
function FotoContoh({ besar, alt = "" }: { besar?: boolean; alt?: string }) {
  return (
    <img
      className={s.potong}
      src={FOTO_CONTOH}
      alt={alt}
      width={1074}
      height={660}
      style={besar ? { left: -715, top: -168 } : { left: -884, top: -294 }}
      loading={besar ? undefined : "lazy"}
    />
  );
}

export function Moderasi({ awal = "dilaporkan" }: PropsLayar & { awal?: AwalModerasi }) {
  const p = PENGATURAN[awal];
  const toast = useToast();
  const [data, setData] = useState<DataModerasi>(p.data);
  const [tab, setTab] = useState<Tab>(p.tab);
  const [sheet, setSheet] = useState<KeadaanSheet | null>(p.sheet ?? null);
  const sudahToast = useRef(false);
  const idPanel = useId();

  useEffect(() => {
    if (p.toast && !sudahToast.current) {
      sudahToast.current = true;
      toast(p.toast[0], p.toast[1]);
    }
  }, [p.toast, toast]);

  const semua = [...data.dilaporkan, ...data.disembunyikan];
  const itemSheet = sheet ? semua.find((i) => i.id === sheet.id) : undefined;

  const buka = (jenis: JenisSheet, i: ItemModerasi) =>
    setSheet({ jenis, id: i.id, alasan: jenis === "hapus" ? i.saranHapus : jenis === "sembunyikan" ? i.saranSembunyi : null, catatan: "" });
  const tutup = () => setSheet(null);

  const sembunyikan = (i: ItemModerasi, alasan: IdAlasan | null) => {
    setData((d) => ({
      dilaporkan: d.dilaporkan.filter((x) => x.id !== i.id),
      disembunyikan: [{ ...i, disembunyikan: { oleh: MODERATOR, jam: JAM_TINDAKAN, alasan } }, ...d.disembunyikan],
    }));
    setSheet(null);
    toast(`${benda(i)} disembunyikan`);
  };
  const hapus = (i: ItemModerasi) => {
    setData((d) => ({ ...d, disembunyikan: d.disembunyikan.filter((x) => x.id !== i.id) }));
    setSheet(null);
    toast(`${benda(i)} dihapus`);
  };
  const tampilkan = (i: ItemModerasi) => {
    setData((d) => ({ ...d, disembunyikan: d.disembunyikan.filter((x) => x.id !== i.id) }));
    toast(`${benda(i)} ditampilkan lagi`);
  };

  const jumlah = (t: Tab) => (p.memuat ? 0 : data[t].length);
  const daftar = data[tab];

  return (
    <div className={s.layar}>
      <div className={s.bilah}>
        <IkonTombol ikon="caret-left" label="Kembali" href={app(RP.hub)} />
        <h1 className={s.judul}>{TEKS_MODERASI.judul}</h1>
      </div>

      <div role="tablist" aria-label="Daftar moderasi" className={s.segmen}>
        {(["dilaporkan", "disembunyikan"] as Tab[]).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} aria-controls={idPanel} className={s.segmenItem} onClick={() => setTab(t)}>
            {t === "dilaporkan" ? "Dilaporkan" : "Disembunyikan"} ({jumlah(t)})
          </button>
        ))}
      </div>

      {p.offline ? <Banner jenis="offline">{TEKS_MODERASI.offline}</Banner> : null}

      <div id={idPanel} role="tabpanel" className={s.daftar}>
        {p.memuat ? (
          <div className={s.daftar} role="status" aria-label="Memuat daftar moderasi">
            {[0, 1, 2].map((n) => (
              <div key={n} className={s.kartuMemuat} aria-hidden>
                <span className={s.blok} />
                <span className={s.garisMemuat}>
                  <span style={{ width: 140, height: 16 }} />
                  <span style={{ width: 100, height: 12 }} />
                  <span style={{ width: 180, height: 12 }} />
                </span>
              </div>
            ))}
          </div>
        ) : daftar.length === 0 ? (
          <div className={s.kosong}>
            <span className={s.kosongLingkar} aria-hidden><Ikon nama={tab === "dilaporkan" ? "check-circle" : "eye"} ukuran={32} /></span>
            <h2 className={s.kosongJudul}>{tab === "dilaporkan" ? TEKS_MODERASI.kosongDilaporkan.judul : TEKS_MODERASI.kosongDisembunyikan.judul}</h2>
            <p className={s.kosongIsi}>{tab === "dilaporkan" ? TEKS_MODERASI.kosongDilaporkan.isi : TEKS_MODERASI.kosongDisembunyikan.isi}</p>
          </div>
        ) : (
          daftar.map((i) => (
            <KartuModerasi
              key={i.id}
              item={i}
              onDetail={() => buka("detail", i)}
              onSembunyikan={() => buka("sembunyikan", i)}
              onHapus={() => buka("hapus", i)}
              onTampilkan={() => tampilkan(i)}
            />
          ))
        )}
      </div>

      {sheet && itemSheet ? (
        sheet.jenis === "detail" ? (
          <SheetDetail
            item={itemSheet}
            onTutup={tutup}
            onSembunyikan={() => buka("sembunyikan", itemSheet)}
            onTampilkan={() => { tutup(); tampilkan(itemSheet); }}
          />
        ) : (
          <SheetTindakan
            keadaan={sheet}
            item={itemSheet}
            onUbah={(k) => setSheet(k)}
            onTutup={tutup}
            onSetuju={() => (sheet.jenis === "hapus" ? hapus(itemSheet) : sembunyikan(itemSheet, sheet.alasan))}
          />
        )
      ) : null}
    </div>
  );
}

function KartuModerasi({ item: i, onDetail, onSembunyikan, onHapus, onTampilkan }: { item: ItemModerasi; onDetail: () => void; onSembunyikan: () => void; onHapus: () => void; onTampilkan: () => void }) {
  const tersembunyi = Boolean(i.disembunyikan);
  const orang = cariOrang(i.orang);
  const nama = orang.panggilan;
  const statusBaris = (
    <div className={s.status}>
      <Chip nada={tersembunyi ? "peringatan" : "netral"}>{tersembunyi ? "Disembunyikan" : "Masih tampil"}</Chip>
      {i.laporan > 0 ? <span className={s.redup}>{i.laporan} laporan</span> : null}
    </div>
  );
  const aksi = tersembunyi ? (
    <div className={s.aksi}>
      <Tombol varian="secondary" onClick={onTampilkan}>Tampilkan lagi</Tombol>
      <button type="button" className={s.bahayaGaris} onClick={onHapus}>Hapus</button>
    </div>
  ) : (
    <button type="button" className={s.bahayaGaris} onClick={onSembunyikan}>Sembunyikan</button>
  );

  if (i.jenis === "komentar") {
    return (
      <article className={s.kartu} aria-label={i.judul}>
        <div className={s.kepala}>
          <span className={s.avatar} aria-hidden>{orang.inisial}</span>
          <div className={s.kepalaTeks}>
            <p className={s.pemilik}>{i.judul}</p>
            <p className={s.redup}>{i.sub}</p>
          </div>
        </div>
        <p className={s.kutipanKotak}>{i.isiKomentar}</p>
        {tersembunyi ? (
          <p className={s.redup}>{garisSembunyi(i)}</p>
        ) : (
          <>
            {statusBaris}
            {i.alasanLaporan ? <p className={s.redup}>{i.alasanLaporan}</p> : null}
          </>
        )}
        {aksi}
      </article>
    );
  }

  return (
    <article className={s.kartu} aria-label={`Foto ${i.judul}`}>
      <div className={s.isi}>
        <button type="button" className={s.thumb} onClick={onDetail} aria-label={`Lihat foto dari ${nama}`}>
          <FotoContoh />
        </button>
        <div className={s.teks}>
          <p className={s.pemilik}>{i.judul}</p>
          {statusBaris}
          {i.alasanLaporan ? <p className={s.redup}>{i.alasanLaporan}</p> : null}
          {!tersembunyi && i.kutipan ? <p className={s.kutipan}>“{i.kutipan}”</p> : null}
          {tersembunyi ? <p className={s.redup}>{garisSembunyi(i)}</p> : null}
        </div>
      </div>
      {aksi}
    </article>
  );
}

function SheetDetail({ item: i, onTutup, onSembunyikan, onTampilkan }: { item: ItemModerasi; onTutup: () => void; onSembunyikan: () => void; onTampilkan: () => void }) {
  const nama = cariOrang(i.orang).panggilan;
  const tersembunyi = Boolean(i.disembunyikan);
  return (
    <SheetModerasi
      judul={`Foto dari ${nama}`}
      subjudul={i.waktu}
      onTutup={onTutup}
      aksi={
        <>
          {tersembunyi ? (
            <Tombol varian="secondary" penuh onClick={onTampilkan}>Tampilkan lagi</Tombol>
          ) : (
            <button type="button" className={s.bahayaGaris} onClick={onSembunyikan}>Sembunyikan</button>
          )}
          <Tombol varian="quiet" penuh onClick={onTutup}>Tutup</Tombol>
        </>
      }
    >
      <div className={s.fotoBesar}><FotoContoh besar alt={`Foto dari ${nama}`} /></div>
      <div className={s.status}>
        <Chip nada={tersembunyi ? "peringatan" : "netral"}>{tersembunyi ? "Disembunyikan" : "Masih tampil"}</Chip>
        {i.laporan > 0 ? <span className={s.redup}>{i.laporan} laporan</span> : null}
      </div>
      {i.alasanLaporan ? <p className={s.redup}>{i.alasanLaporan}</p> : null}
      {tersembunyi ? <p className={s.redup}>{garisSembunyi(i)}</p> : null}
    </SheetModerasi>
  );
}

function SheetTindakan({ keadaan, item: i, onUbah, onTutup, onSetuju }: { keadaan: KeadaanSheet; item: ItemModerasi; onUbah: (k: KeadaanSheet) => void; onTutup: () => void; onSetuju: () => void }) {
  const idCatatan = useId();
  const idPesan = useId();
  const foto = i.jenis === "foto";
  const hapus = keadaan.jenis === "hapus";
  const kabar = alasanKabar(i.jenis, keadaan.alasan);
  const penerima = foto ? "Pengunggah" : "Penulis";
  const judul = `${hapus ? "Hapus" : "Sembunyikan"} ${foto ? "foto" : "komentar"} ini?`;
  const subjudul = hapus
    ? `${foto ? "Foto" : "Komentar"} hilang untuk semua dan tidak bisa dikembalikan. ${penerima} diberi kabar.`
    : kabar ? `${penerima} diberi kabar dengan alasan: ${kabar}` : `${penerima} diberi kabar.`;
  const tombol = hapus ? `Hapus ${foto ? "foto" : "komentar"}` : "Sembunyikan";
  return (
    <SheetModerasi
      judul={judul}
      subjudul={subjudul}
      onTutup={onTutup}
      aksi={
        <>
          <Tombol varian="danger" penuh onClick={onSetuju}>{tombol}</Tombol>
          <Tombol varian="quiet" penuh onClick={onTutup}>Batal</Tombol>
        </>
      }
    >
      <fieldset className={s.grup}>
        <legend className={s.labelMedan}>Alasan (opsional)</legend>
        <div className={s.chipBaris}>
          {ALASAN.map((a) => (
            <Chip key={a.id} terpilih={keadaan.alasan === a.id} onClick={() => onUbah({ ...keadaan, alasan: keadaan.alasan === a.id ? null : a.id })}>
              {a.label}
            </Chip>
          ))}
        </div>
      </fieldset>
      <div className={s.medan}>
        <label htmlFor={idCatatan} className={s.labelMedan}>Catatan</label>
        <div className={s.kotak}>
          <textarea
            id={idCatatan}
            rows={1}
            value={keadaan.catatan}
            maxLength={TEKS_MODERASI.batasCatatan}
            placeholder="Tambah catatan"
            aria-describedby={idPesan}
            onChange={(e) => onUbah({ ...keadaan, catatan: e.target.value })}
          />
          <span className={s.hitung} aria-hidden>{keadaan.catatan.length}/{TEKS_MODERASI.batasCatatan}</span>
        </div>
        <p id={idPesan} className={s.redup}>{TEKS_MODERASI.hanyaPanitia}</p>
      </div>
    </SheetModerasi>
  );
}

/* Varian keadaan untuk registri (sub-rute panitia/moderasi/...). */
export const ModerasiAdaKomentar = (p: PropsLayar) => <Moderasi {...p} awal="ada-komentar" />;
export const ModerasiKomentarDisembunyikan = (p: PropsLayar) => <Moderasi {...p} awal="komentar-disembunyikan" />;
export const ModerasiDisembunyikan = (p: PropsLayar) => <Moderasi {...p} awal="disembunyikan" />;
export const ModerasiDisembunyikanAdaKomentar = (p: PropsLayar) => <Moderasi {...p} awal="disembunyikan-ada-komentar" />;
export const ModerasiSembunyikan = (p: PropsLayar) => <Moderasi {...p} awal="sembunyikan" />;
export const ModerasiSembunyikanKomentar = (p: PropsLayar) => <Moderasi {...p} awal="sembunyikan-komentar" />;
export const ModerasiHapusFoto = (p: PropsLayar) => <Moderasi {...p} awal="hapus-foto" />;
export const ModerasiHapusKomentar = (p: PropsLayar) => <Moderasi {...p} awal="hapus-komentar" />;
export const ModerasiDetailFoto = (p: PropsLayar) => <Moderasi {...p} awal="detail-foto" />;
export const ModerasiFotoDisembunyikan = (p: PropsLayar) => <Moderasi {...p} awal="foto-disembunyikan" />;
export const ModerasiKosongDilaporkan = (p: PropsLayar) => <Moderasi {...p} awal="kosong-dilaporkan" />;
export const ModerasiKosongDisembunyikan = (p: PropsLayar) => <Moderasi {...p} awal="kosong-disembunyikan" />;
export const ModerasiMemuat = (p: PropsLayar) => <Moderasi {...p} awal="memuat" />;
export const ModerasiOffline = (p: PropsLayar) => <Moderasi {...p} awal="offline" />;
export const ModerasiDitanganiLain = (p: PropsLayar) => <Moderasi {...p} awal="ditangani-lain" />;
