"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cariOrang } from "../../../data/orang";
import { PORTAL_FOTOGRAFER } from "../../../data/peran";
import { teks } from "../../../theme/Tema";
import { Banner, Ikon, Sheet, Skeleton, Tombol, useToast } from "../../../ui";
import { Bilah } from "./bersama";
import {
  ALBUM_PORTAL, ANTREAN_GAGAL, ANTREAN_MENGUNGGAH, ANTREAN_OFFLINE, ANTREAN_SELESAI, FOTO_PORTAL, FOTO_TERKIRIM, ID_ALBUM_OPENING,
  OFFLINE_HITUNG, TEKS_PORTAL, type Album, type Berkas, type FotoTerkirim,
} from "./data-lokal";
import { DAFTAR_LAYAR } from "../../rute";
import s from "./portal.module.css";

/*
 * Portal fotografer (halaman 33, 55872 sampai 56418, dan 58955 desktop). Satu komponen untuk semua keadaan:
 * tata letak responsif lewat container query (HP bertumpuk, 900 px ke atas dua kolom seperti frame 58955).
 * Tidak ada pengiriman asli: memilih foto memulai simulasi lokal dengan angka desain, lalu Selesai dikirim.
 */

export type StatusKirim = "idle" | "mengirim" | "selesai" | "gagal";
type Hitung = { terkirim: number; dilewati: number; gagal: number; menunggu: number; total: number };
type Tampilan = "unggah" | "fotomu" | "offline" | "tautan-mati";

export type PropsPortal = {
  status?: StatusKirim;
  tampilan?: Tampilan;
  sheetAlbum?: boolean;
  fotomu?: "daftar" | "memuat" | "foto" | "hapus";
  /** Toast Selesai dikirim saat layar dibuka (56061). */
  toastAwal?: boolean;
  /** Tata letak dua kolom selalu (dipakai lapisan desktop). */
  lebar?: boolean;
};

const AWAL: Record<StatusKirim, { hitung: Hitung; berkas: Berkas[]; lainnya: number }> = {
  idle: { hitung: { terkirim: 0, dilewati: 0, gagal: 0, menunggu: 0, total: 0 }, berkas: [], lainnya: 0 },
  mengirim: { hitung: PORTAL_FOTOGRAFER.mengunggah, berkas: ANTREAN_MENGUNGGAH, lainnya: 34 },
  selesai: { hitung: PORTAL_FOTOGRAFER.selesai, berkas: ANTREAN_SELESAI, lainnya: 0 },
  gagal: { hitung: PORTAL_FOTOGRAFER.adaGagal, berkas: ANTREAN_GAGAL, lainnya: 0 },
};

const STATUS_TEKS: Record<Berkas["status"], string> = { mengirim: "Mengirim", mengecilkan: "Mengecilkan foto", menunggu: "Menunggu", terkirim: "Terkirim", gagal: "Gagal" };

function FotoKecil({ geser, ukuran }: { geser: number; ukuran: number }) {
  return <img className={s.foto} src={FOTO_PORTAL} alt="" width={ukuran} height={ukuran} loading="lazy" style={{ objectPosition: `${geser}% 50%` }} />;
}

/* ---------- Kepala ---------- */

function KepalaPortal({ lengkap, tanpaSapaan }: { lengkap: boolean; tanpaSapaan?: boolean }) {
  const toast = useToast();
  const p = PORTAL_FOTOGRAFER;
  return (
    <header className={s.kepala}>
      <div className={s.barisJudul}>
        <div className={s.judulTeks}>
          <p className={s.penanda}>{p.label}</p>
          {tanpaSapaan ? null : <h1 className={teks.heading1}>Halo, {cariOrang(p.orang).panggilan}</h1>}
          {tanpaSapaan ? null : <p className={`${teks.bodyS} ${s.redup}`} data-intro={lengkap ? undefined : "ringkas"}>{p.studio}</p>}
        </div>
        {tanpaSapaan ? null : (
          <div className={s.bahasa} role="group" aria-label="Bahasa">
            <button type="button" aria-pressed="true" aria-label="Bahasa Indonesia">ID</button>
            {/* Teks bahasa Inggris belum ada di data dummy: tombol memberi tahu, bukan diam. */}
            <button type="button" aria-pressed="false" aria-label="English" onClick={() => toast("Versi bahasa Inggris belum tersedia di pratinjau ini.", "info")}>EN</button>
          </div>
        )}
      </div>
      {tanpaSapaan ? null : (
        <div className={s.intro} data-intro={lengkap ? undefined : "ringkas"}>
          <p className={teks.bodyM}>{p.teks}</p>
          <p className={`${teks.bodyS} ${s.redup}`}>{p.berlaku}</p>
        </div>
      )}
    </header>
  );
}

/* ---------- Kartu ---------- */

function KartuAlbum({ album, onGanti }: { album: Album; onGanti: () => void }) {
  return (
    <section className={s.kartu} aria-labelledby="judul-album">
      <h2 id="judul-album" className={teks.heading2}>Album tujuan</h2>
      <button type="button" className={s.album} aria-haspopup="dialog" onClick={onGanti} aria-label={`Album tujuan: ${album.judul}. Ganti`}>
        <span className={s.albumTeks}>
          <span className={teks.title}>{album.judul}</span>
          <span className={`${teks.bodyS} ${s.redup}`}>{album.info}</span>
        </span>
        <span className={`${teks.titleS} ${s.ganti}`}>Ganti</span>
        <Ikon nama="caret-down" className={s.redup} />
      </button>
      <p className={`${teks.bodyS} ${s.redup}`}>{TEKS_PORTAL.albumCatatan}</p>
    </section>
  );
}

function KartuUnggah({ onPilih, catatan }: { onPilih: () => void; catatan: boolean }) {
  const foto = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const [seret, setSeret] = useState(false);
  const u = TEKS_PORTAL.unggah;
  const ambil = (daftar: FileList | null) => { if (daftar && daftar.length) onPilih(); };
  return (
    <section className={s.kartu} aria-labelledby="judul-unggah" data-bagian="unggah">
      <h2 id="judul-unggah" className={teks.heading2}>{u.judul}</h2>
      <div
        className={s.areaUnggah}
        data-seret={seret || undefined}
        onDragOver={(e) => { e.preventDefault(); setSeret(true); }}
        onDragLeave={() => setSeret(false)}
        onDrop={(e) => { e.preventDefault(); setSeret(false); ambil(e.dataTransfer.files); }}
      >
        <span className={s.lingkarUnggah} aria-hidden><Ikon nama="images" /></span>
        <p className={teks.title}>{u.ajakan}</p>
        <p className={`${teks.bodyS} ${s.redup}`}>{u.format}</p>
      </div>
      <input ref={foto} type="file" accept="image/jpeg,image/png,image/webp,image/heic,.heic" multiple hidden onChange={(e) => ambil(e.target.files)} />
      <input ref={folder} type="file" multiple hidden onChange={(e) => ambil(e.target.files)} {...{ webkitdirectory: "" }} />
      <Tombol penuh onClick={() => foto.current?.click()}>Pilih foto</Tombol>
      <Tombol penuh varian="secondary" onClick={() => folder.current?.click()}>Pilih folder</Tombol>
      {catatan ? (
        <>
          <p className={`${teks.bodyS} ${s.redup}`}>{TEKS_PORTAL.terputus}</p>
          <p className={`${teks.bodyS} ${s.redup}`}>{PORTAL_FOTOGRAFER.catatanUkuran}</p>
        </>
      ) : null}
    </section>
  );
}

function BarisBerkas({ b, onCoba, onHapus }: { b: Berkas; onCoba?: () => void; onHapus?: () => void }) {
  return (
    <li className={s.berkas}>
      <FotoKecil geser={b.geser} ukuran={40} />
      <div className={s.berkasTeks}>
        <span className={teks.bodyM}>{b.nama}</span>
        <span className={`${teks.bodyS} ${b.status === "gagal" ? s.gagal : s.redup}`}>
          {b.status === "mengirim" ? `Mengirim ${b.persen}%` : b.status === "gagal" ? `Gagal · ${b.alasan}` : STATUS_TEKS[b.status]}
        </span>
        {b.status === "mengirim" ? <Bilah nilai={(b.persen ?? 0) / 100} label={`${b.nama} terkirim ${b.persen} persen`} /> : null}
        {b.status === "gagal" ? (
          <span className={s.aksiBerkas}>
            <button type="button" className={s.cobaLagi} onClick={onCoba} aria-label={`Coba lagi ${b.nama}`}>Coba lagi</button>
            <button type="button" className={s.hapusBerkas} onClick={onHapus} aria-label={`Hapus ${b.nama} dari daftar`}>Hapus dari daftar</button>
          </span>
        ) : null}
      </div>
    </li>
  );
}

function KartuStatus({ status, hitung, berkas, lainnya, onCoba, onHapus, onCobaSemua, onBersihkan }: {
  status: Exclude<StatusKirim, "idle">; hitung: Hitung; berkas: Berkas[]; lainnya: number;
  onCoba: (nama: string) => void; onHapus: (nama: string) => void; onCobaSemua: () => void; onBersihkan: () => void;
}) {
  const judul = status === "mengirim" ? "Sedang mengirim" : status === "selesai" ? "Selesai dikirim" : "Ada yang gagal";
  return (
    <section className={s.kartu} aria-labelledby="judul-status" data-bagian="status" aria-live="polite">
      <div className={s.kartuKepala}>
        <h2 id="judul-status" className={teks.heading2}>{judul}</h2>
        {status === "mengirim" ? <span className={s.chipNetral}>{hitung.menunggu} lagi</span> : null}
      </div>
      <div className={s.kemajuan}>
        <div className={s.kemajuanLabel}>
          <span className={`${teks.bodyS} ${s.redup}`}>Kemajuan pengiriman</span>
          <span className={teks.bodyS}>{hitung.terkirim} dari {hitung.total}</span>
        </div>
        <Bilah nilai={hitung.total ? hitung.terkirim / hitung.total : 0} label="Kemajuan pengiriman" />
      </div>
      <p className={teks.bodyS}>{hitung.terkirim} terkirim · {hitung.dilewati} dilewati · {hitung.gagal} gagal · {hitung.menunggu} menunggu</p>
      <ul className={s.daftarBerkas}>
        {berkas.map((b) => <BarisBerkas key={b.nama} b={b} onCoba={() => onCoba(b.nama)} onHapus={() => onHapus(b.nama)} />)}
      </ul>
      {lainnya > 0 ? <p className={`${teks.bodyS} ${s.redup}`}>Dan {lainnya} foto lain di antrean.</p> : null}
      {status === "selesai" ? <Tombol varian="quiet" penuh onClick={onBersihkan}>Bersihkan yang selesai</Tombol> : null}
      {status === "gagal" && hitung.gagal > 0 ? <Tombol varian="secondary" penuh onClick={onCobaSemua}>Coba lagi semua yang gagal ({hitung.gagal})</Tombol> : null}
    </section>
  );
}

/* ---------- Fotomu ---------- */

type Saring = "semua" | "umum" | "opening";

function BagianFotomu({ awal }: { awal: NonNullable<PropsPortal["fotomu"]> }) {
  const [foto, setFoto] = useState<FotoTerkirim[]>(FOTO_TERKIRIM);
  const [saring, setSaring] = useState<Saring>("semua");
  const [tampil, setTampil] = useState(9);
  const [buka, setBuka] = useState<FotoTerkirim | null>(awal === "foto" || awal === "hapus" ? FOTO_TERKIRIM[0] : null);
  const [hapus, setHapus] = useState(awal === "hapus");
  const toast = useToast();
  const opening = ALBUM_PORTAL.find((a) => a.id === ID_ALBUM_OPENING)!;
  const jumlah = { umum: foto.filter((f) => f.album === "umum").length, opening: foto.filter((f) => f.album === "opening").length };
  const daftar = foto.filter((f) => saring === "semua" || f.album === saring);
  const pilihan: { id: Saring; label: string }[] = [
    { id: "semua", label: "Semua" },
    { id: "umum", label: `Umum (${jumlah.umum})` },
    { id: "opening", label: `${opening.judul} (${jumlah.opening})` },
  ];
  const judulAlbum = (f: FotoTerkirim) => (f.album === "umum" ? "Umum" : opening.judul);

  return (
    <section className={s.fotomu} aria-labelledby="judul-fotomu" data-bagian="fotomu">
      <div className={s.kartuKepala}>
        <h2 id="judul-fotomu" className={teks.heading2}>{TEKS_PORTAL.fotomu}</h2>
        {awal === "memuat" ? null : <span className={`${teks.bodyS} ${s.redup}`}>{foto.length} foto</span>}
      </div>
      {awal === "memuat" ? (
        <div className={s.kisi} role="status" aria-label="Memuat fotomu">
          {Array.from({ length: 12 }, (_, i) => <div key={i} className={s.ubin}><Skeleton lebar="100%" tinggi={114} lembut /></div>)}
        </div>
      ) : (
        <>
          <div className={s.saring} role="group" aria-label="Saring album">
            {pilihan.map((p) => (
              <button key={p.id} type="button" className={s.chipSaring} aria-pressed={saring === p.id} onClick={() => { setSaring(p.id); setTampil(9); }}>{p.label}</button>
            ))}
          </div>
          <ul className={s.kisi}>
            {daftar.slice(0, tampil).map((f) => (
              <li key={f.id} className={s.ubin}>
                <button type="button" className={s.ubinTombol} onClick={() => setBuka(f)} aria-label={`Buka foto ${judulAlbum(f)}, ${f.jam}`}>
                  <img className={s.foto} src={FOTO_PORTAL} alt="" width={114} height={114} loading="lazy" style={{ objectPosition: `${f.geser}% 50%` }} />
                </button>
              </li>
            ))}
          </ul>
          {tampil < daftar.length ? (
            <Tombol varian="secondary" className={s.muatLagi} onClick={() => setTampil((t) => t + 9)}>Muat lagi</Tombol>
          ) : null}
        </>
      )}

      <Sheet terbuka={Boolean(buka) && !hapus} onTutup={() => setBuka(null)} judul={buka ? judulAlbum(buka) : ""} varian="formulir">
        {buka ? (
          <>
            <p className={`${teks.bodyS} ${s.redup} ${s.subSheet}`}>{buka.jam}</p>
            <img className={s.fotoBesar} src={FOTO_PORTAL} alt={`Foto ${judulAlbum(buka)}, ${buka.jam}`} width={358} height={239} style={{ objectPosition: `${buka.geser}% 50%` }} />
            <p className={`${teks.bodyS} ${s.redup}`}>{TEKS_PORTAL.ukuranUnduhan}</p>
            <Tombol varian="secondary" penuh onClick={() => setHapus(true)}>Hapus foto</Tombol>
          </>
        ) : null}
      </Sheet>
      <Sheet
        terbuka={hapus}
        onTutup={() => { setHapus(false); setBuka(null); }}
        judul={TEKS_PORTAL.hapus.judul}
        varian="konfirmasi"
        aksi={
          <>
            <Tombol varian="danger" penuh onClick={() => {
              const id = buka?.id;
              setFoto((d) => d.filter((f) => f.id !== id));
              setHapus(false);
              setBuka(null);
              toast("Foto dihapus dari Momen", "sukses");
            }}>Hapus foto</Tombol>
            <Tombol varian="quiet" penuh onClick={() => { setHapus(false); setBuka(null); }}>Batal</Tombol>
          </>
        }
      >
        <p className={`${teks.bodyM} ${s.redup}`}>{TEKS_PORTAL.hapus.teks}</p>
      </Sheet>
    </section>
  );
}

/* ---------- Sheet album ---------- */

function SheetAlbum({ terbuka, pilih, onPilih, onTutup }: { terbuka: boolean; pilih: string; onPilih: (id: string) => void; onTutup: () => void }) {
  let hariLalu: string | undefined;
  const isi: ReactNode[] = [];
  for (const a of ALBUM_PORTAL) {
    if (a.hari && a.hari !== hariLalu) {
      hariLalu = a.hari;
      isi.push(<li key={`h-${a.id}`} className={s.pitaHari} aria-hidden>{a.hari}</li>);
    }
    isi.push(
      <li key={a.id}>
        <button type="button" className={s.pilihanAlbum} aria-pressed={a.id === pilih} onClick={() => onPilih(a.id)} aria-label={`${a.judul}${a.hari ? `, ${a.hari.toLowerCase()}` : ""}. ${a.keterangan}`}>
          <span className={s.albumTeks}>
            <span className={teks.title}>{a.judul}</span>
            <span className={`${teks.bodyS} ${s.redup}`}>{a.keterangan}</span>
          </span>
          {a.id === pilih ? <Ikon nama="check" className={s.centang} /> : null}
        </button>
      </li>,
    );
  }
  return (
    <Sheet terbuka={terbuka} onTutup={onTutup} judul={TEKS_PORTAL.pilihAlbum.judul} varian="formulir">
      <p className={`${teks.bodyS} ${s.redup} ${s.subSheet}`}>{TEKS_PORTAL.pilihAlbum.teks}</p>
      <ul className={s.daftarAlbum}>{isi}</ul>
    </Sheet>
  );
}

/* ---------- Portal ---------- */

export function Portal({ status: statusAwal = "idle", tampilan = "unggah", sheetAlbum = false, fotomu = "daftar", toastAwal, lebar }: PropsPortal) {
  const toast = useToast();
  const [status, setStatus] = useState<StatusKirim>(statusAwal);
  const [hitung, setHitung] = useState<Hitung>(AWAL[statusAwal].hitung);
  const [berkas, setBerkas] = useState<Berkas[]>(AWAL[statusAwal].berkas);
  const [lainnya, setLainnya] = useState(AWAL[statusAwal].lainnya);
  const [album, setAlbum] = useState(statusAwal === "idle" ? "umum" : ID_ALBUM_OPENING);
  const [sheet, setSheet] = useState(sheetAlbum);
  const [simulasi, setSimulasi] = useState(false);

  const ke = (st: StatusKirim) => {
    setStatus(st);
    setHitung(AWAL[st].hitung);
    setBerkas(AWAL[st].berkas);
    setLainnya(AWAL[st].lainnya);
  };

  const sudahToast = useRef(false);
  useEffect(() => {
    if (!toastAwal || sudahToast.current) return;
    sudahToast.current = true;
    toast(PORTAL_FOTOGRAFER.selesai.teks, "info");
  }, [toastAwal, toast]);

  // Simulasi pengiriman lokal: Sedang mengirim, lalu Selesai dikirim dengan toast (56061).
  useEffect(() => {
    if (!simulasi) return;
    const t = window.setTimeout(() => {
      ke("selesai");
      setSimulasi(false);
      toast(PORTAL_FOTOGRAFER.selesai.teks, "info");
    }, 2600);
    return () => window.clearTimeout(t);
  }, [simulasi, toast]);

  const mulai = () => { ke("mengirim"); setSimulasi(true); };

  const selesaikanGagal = (sisa: Berkas[], h: Hitung) => {
    setBerkas(sisa);
    setHitung(h);
    if (h.gagal === 0) setStatus("selesai");
  };
  const coba = (nama: string) => {
    const sisa = berkas.map((b) => (b.nama === nama ? { ...b, status: "terkirim" as const, alasan: undefined } : b));
    selesaikanGagal(sisa, { ...hitung, terkirim: hitung.terkirim + 1, gagal: hitung.gagal - 1 });
  };
  const hapusBerkas = (nama: string) => {
    selesaikanGagal(berkas.filter((b) => b.nama !== nama), { ...hitung, gagal: hitung.gagal - 1, total: hitung.total - 1 });
  };
  const cobaSemua = () => {
    const n = berkas.filter((b) => b.status === "gagal").length;
    selesaikanGagal(berkas.map((b) => ({ ...b, status: "terkirim" as const, alasan: undefined })), { ...hitung, terkirim: hitung.terkirim + n, gagal: 0 });
  };

  const albumAktif = ALBUM_PORTAL.find((a) => a.id === album)!;

  if (tampilan === "tautan-mati") {
    return (
      <div className={s.portal}>
        <KepalaPortal lengkap={false} tanpaSapaan />
        <section className={`${s.kartu} ${s.tautanMati}`} role="alert">
          <span className={s.lingkarKunci} aria-hidden><Ikon nama="lock-simple" ukuran={32} /></span>
          <h1 className={teks.heading2}>{TEKS_PORTAL.tautanMati.judul}</h1>
          <p className={`${teks.bodyM} ${s.redup}`}>{TEKS_PORTAL.tautanMati.teks}</p>
        </section>
      </div>
    );
  }

  if (tampilan === "offline") {
    const h = OFFLINE_HITUNG;
    return (
      <div className={s.portal}>
        <KepalaPortal lengkap={false} />
        <Banner jenis="offline">{TEKS_PORTAL.offline}</Banner>
        <KartuStatus status="mengirim" hitung={h} berkas={ANTREAN_OFFLINE} lainnya={h.lainnya} onCoba={() => {}} onHapus={() => {}} onCobaSemua={() => {}} onBersihkan={() => {}} />
      </div>
    );
  }

  return (
    <div className={s.portal} data-lebar={lebar || undefined} data-tampilan={tampilan}>
      <KepalaPortal lengkap={status === "idle" && tampilan === "unggah"} />
      <div className={s.tata}>
        {tampilan === "unggah" ? (
          <div className={s.kolomKiri}>
            <KartuAlbum album={albumAktif} onGanti={() => setSheet(true)} />
            {status !== "idle" ? (
              <KartuStatus status={status} hitung={hitung} berkas={berkas} lainnya={lainnya} onCoba={coba} onHapus={hapusBerkas} onCobaSemua={cobaSemua} onBersihkan={() => ke("idle")} />
            ) : null}
            {status === "idle" || status === "mengirim" ? <KartuUnggah onPilih={mulai} catatan={status === "idle"} /> : null}
            {status === "gagal" ? <p className={`${teks.bodyS} ${s.redup}`}>{PORTAL_FOTOGRAFER.catatanUkuran}</p> : null}
          </div>
        ) : null}
        <div className={s.kolomKanan}>
          <BagianFotomu awal={fotomu} />
        </div>
      </div>
      {tampilan === "unggah" ? <p className={`${teks.bodyS} ${s.redup}`}>{PORTAL_FOTOGRAFER.catatanTautan}</p> : null}
      <SheetAlbum terbuka={sheet} pilih={album} onPilih={(id) => { setAlbum(id); setSheet(false); }} onTutup={() => setSheet(false)} />
    </div>
  );
}

/** Lapisan desktop 1024 (58955): portal yang sama, dua kolom. Tutup kembali ke daftar layar. */
export function LapisDesktop({ children }: { children: ReactNode }) {
  return (
    <div className={s.lapis} role="region" aria-label="Portal fotografer, desktop">
      <div className={s.lapisBilah}>
        <span className={`${teks.bodyS} ${s.redup}`}>Portal fotografer · desktop 1024</span>
        <Link className={s.tutup} href={DAFTAR_LAYAR}>Tutup layar</Link>
      </div>
      <div className={s.kanvas}>{children}</div>
    </div>
  );
}

/* ---------- Layar terdaftar (sub-rute keadaan) ---------- */

export const PortalMasuk = () => <Portal />;
export const PortalPilihAlbum = () => <Portal sheetAlbum />;
export const PortalMengunggah = () => <Portal status="mengirim" />;
export const PortalSelesai = () => <Portal status="selesai" toastAwal />;
export const PortalGagal = () => <Portal status="gagal" />;
export const PortalFotomu = () => <Portal tampilan="fotomu" />;
export const PortalFotoDibuka = () => <Portal tampilan="fotomu" fotomu="foto" />;
export const PortalHapusFoto = () => <Portal tampilan="fotomu" fotomu="hapus" />;
export const PortalMemuat = () => <Portal tampilan="fotomu" fotomu="memuat" />;
export const PortalOffline = () => <Portal tampilan="offline" />;
export const PortalTautanMati = () => <Portal tampilan="tautan-mati" />;
export const PortalDesktop = () => (
  <LapisDesktop>
    <Portal status="mengirim" lebar />
  </LapisDesktop>
);
