"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cariOrang } from "../../../data/orang";
import { ABSEN_SESI_PANITIA, type CatatanHadir } from "../../../data/peran";
import { useDemo } from "../../../shell/Demo";
import { Avatar, Banner, Ikon, IkonTombol, Sheet, Skeleton, Tombol, TombolTautan } from "../../../ui";
import u from "../../../ui/ui.module.css";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import s from "./absen.module.css";

/*
 * Absen sesi di HP panitia (halaman 29): 49383 Belum hadir, 49492 Hadir, 49593 Pilih sesi (sheet),
 * 49706 Dicatat hadir dengan Urungkan, 49811 Batalkan hadir (konfirmasi), 49897 Semua sudah hadir,
 * 49957 Belum ada sesi, 49996 Memuat, 50078 Offline. Keadaan awal lewat prop `awal`.
 */

export type AwalAbsenSesi = "belum" | "hadir" | "pilih-sesi" | "dicatat" | "batalkan" | "semua" | "kosong" | "memuat" | "offline";

const A = ABSEN_SESI_PANITIA;
const JAM_DICATAT = "08.20";

/** Header layar: tombol Kembali 44 dan judul 26 (Bilah desain). */
export function KepalaAbsen({ judul, kembaliKe }: { judul: string; kembaliKe: string }) {
  return (
    <header className={s.kepala}>
      <IkonTombol ikon="caret-left" label="Kembali" href={kembaliKe} />
      <h1 className={s.judul}>{judul}</h1>
    </header>
  );
}

function Memuat() {
  return (
    <div className={s.isi} role="status" aria-label="Memuat absen sesi">
      <Skeleton tinggi={48} lembut />
      <div className={s.skeletonRingkas}>
        <Skeleton lebar={160} tinggi={28} lembut />
        <Skeleton tinggi={8} batang lembut />
        <Skeleton lebar={100} tinggi={12} batang lembut />
      </div>
      <Skeleton tinggi={44} lembut />
      <div className={s.daftar}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className={s.barisSkeleton}>
            <Skeleton lebar={40} tinggi={40} bulat lembut />
            <div className={s.teksSkeleton}>
              <Skeleton lebar={120} tinggi={12} batang lembut />
              <Skeleton lebar="100%" tinggi={12} batang lembut />
            </div>
            <Skeleton lebar={112} tinggi={40} lembut />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Sheet Pilih sesi: judul 18 dengan tombol tutup (pola Sheet fondasi, kepala bertombol). */
function SheetPilihSesi({ terbuka, onTutup }: { terbuka: boolean; onTutup: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const idJudul = useId();
  const tutupRef = useRef(onTutup);
  useEffect(() => { tutupRef.current = onTutup; });
  useEffect(() => {
    if (!terbuka) return;
    const pemicu = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const tekan = (e: KeyboardEvent) => { if (e.key === "Escape") tutupRef.current(); };
    document.addEventListener("keydown", tekan);
    return () => { document.removeEventListener("keydown", tekan); pemicu?.focus?.(); };
  }, [terbuka]);
  if (!terbuka) return null;
  return (
    <div className={u.scrim} onClick={onTutup}>
      <div ref={ref} className={`${u.sheet} ${s.sheetSesi}`} role="dialog" aria-modal="true" aria-labelledby={idJudul} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className={u.pegangan} aria-hidden><span /></div>
        <div className={u.sheetKepala}>
          <h2 id={idJudul} className={u.sheetJudulKecil}>{A.pilihSesi.judul}</h2>
          <IkonTombol ikon="x" label="Tutup" onClick={onTutup} />
        </div>
        <div className={s.daftar}>
          <button type="button" className={s.sesiDipilih} aria-pressed="true" onClick={onTutup}>
            <Ikon nama="check-circle" className={s.ikonSukses} />
            <span className={s.teks}>
              <span className={s.namaSukses}>{A.pilihSesi.namaSesi}</span>
              <span className={s.info}>{A.pilihSesi.keterangan}</span>
            </span>
          </button>
        </div>
        <TombolTautan varian="secondary" penuh href={app(RP.aturAbsen)}>{A.pilihSesi.aksi}</TombolTautan>
      </div>
    </div>
  );
}

export function AbsenSesi({ awal = "belum" }: { awal?: AwalAbsenSesi }) {
  const { jam } = useDemo();
  const semua = awal === "semua";
  const [belum, setBelum] = useState<string[]>(() => (semua ? [] : awal === "dicatat" ? A.belumHadir.filter((id) => id !== "bagas") : [...A.belumHadir]));
  const [hadirManual, setHadirManual] = useState<CatatanHadir[]>(() =>
    awal === "dicatat" ? [...A.hadirManual, { orang: "bagas", jam: JAM_DICATAT, cara: "Dicatat panitia" }] : [...A.hadirManual],
  );
  const [tab, setTab] = useState<"belum" | "hadir">(awal === "hadir" || awal === "batalkan" ? "hadir" : "belum");
  const [cari, setCari] = useState("");
  const [sheetSesi, setSheetSesi] = useState(awal === "pilih-sesi");
  const [batal, setBatal] = useState<string | null>(awal === "batalkan" ? "bima" : null);
  const [urungkan, setUrungkan] = useState<string | null>(awal === "dicatat" ? "bagas" : null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const kembali = app(RP.hub);
  if (awal === "memuat") {
    return (
      <div className={s.layar}>
        <KepalaAbsen judul="Absen sesi" kembaliKe={kembali} />
        <Memuat />
      </div>
    );
  }
  if (awal === "kosong") {
    return (
      <div className={s.layar}>
        <KepalaAbsen judul="Absen sesi" kembaliKe={kembali} />
        <section className={s.kosong}>
          <span className={s.lingkar} aria-hidden><Ikon nama="user-focus" ukuran={32} /></span>
          <h2 className={s.kosongJudul}>Belum ada sesi dengan absen menyala</h2>
          <p className={s.kosongIsi}>Absen hanya dipakai di sesi tertentu. Nyalakan untuk sesi yang perlu dicatat.</p>
          <TombolTautan penuh href={app(RP.aturAbsen)}>Atur absen per sesi</TombolTautan>
        </section>
      </div>
    );
  }

  const hadir = A.total - belum.length;
  const q = cari.trim().toLowerCase();
  const cocok = (id: string) => {
    const o = cariOrang(id);
    return !q || o.nama.toLowerCase().includes(q) || o.panggilan.toLowerCase().includes(q);
  };

  const catat = (id: string) => {
    setBelum((b) => b.filter((x) => x !== id));
    setHadirManual((h) => [...h, { orang: id, jam: jam || JAM_DICATAT, cara: "Dicatat panitia" }]);
    setUrungkan(id);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setUrungkan(null), 6000);
  };
  const kembalikan = (id: string) => {
    setHadirManual((h) => h.filter((c) => c.orang !== id));
    // Kembali ke Belum hadir dengan urutan semula (urutan desain), orang di luar daftar awal di akhir.
    setBelum((b) => {
      const ada = new Set([...b, id]);
      const urutan: readonly string[] = A.belumHadir;
      return [...urutan.filter((x) => ada.has(x)), ...[...ada].filter((x) => !urutan.includes(x))];
    });
  };
  const urung = () => {
    if (!urungkan) return;
    kembalikan(urungkan);
    setUrungkan(null);
    window.clearTimeout(timer.current);
  };
  const konfirmasiBatal = () => {
    if (batal) kembalikan(batal);
    setBatal(null);
  };

  const daftarBelum = belum.filter(cocok);
  const daftarHadir = hadirManual.filter((c) => cocok(c.orang));
  const yangBatal = batal ? cariOrang(batal) : null;

  return (
    <div className={s.layar}>
      <KepalaAbsen judul="Absen sesi" kembaliKe={kembali} />
      {awal === "offline" ? <Banner jenis="offline">Tidak ada koneksi. Daftar hadir mungkin belum yang terbaru.</Banner> : null}

      <div className={s.medan}>
        <span className={s.label} id="absen-label-sesi">Sesi</span>
        <button type="button" className={s.kotakPilih} aria-labelledby="absen-label-sesi absen-isi-sesi" aria-haspopup="dialog" onClick={() => setSheetSesi(true)}>
          <span id="absen-isi-sesi" className={s.isiPilih}>{A.judulSesi}</span>
          <Ikon nama="caret-down" className={s.redup} />
        </button>
      </div>

      <TombolTautan varian="secondary" penuh href={app(RP.absenTablet)}>Mode tablet</TombolTautan>

      <section className={s.ringkasan} aria-label="Ringkasan hadir">
        <p className={s.hitungan}>{hadir} dari {A.total} hadir</p>
        <div className={s.bilah} role="progressbar" aria-label="Peserta hadir" aria-valuemin={0} aria-valuemax={A.total} aria-valuenow={hadir}>
          <span style={{ width: `${(hadir / A.total) * 100}%` }} />
        </div>
        <p className={s.info}>{A.dibukaSampai}</p>
      </section>

      <div role="tablist" aria-label="Daftar hadir" className={s.segmen}>
        <button type="button" role="tab" aria-selected={tab === "belum"} onClick={() => setTab("belum")}>Belum hadir ({belum.length})</button>
        <button type="button" role="tab" aria-selected={tab === "hadir"} onClick={() => setTab("hadir")}>Hadir ({hadir})</button>
      </div>

      <label className={s.cari}>
        <Ikon nama="magnifying-glass" className={s.redup} />
        <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama" aria-label="Cari nama" />
      </label>

      {tab === "belum" ? (
        belum.length === 0 ? (
          <section className={s.semuaHadir}>
            <span className={s.lingkarSukses} aria-hidden><Ikon nama="check-circle" ukuran={32} /></span>
            <h2 className={s.kosongJudul}>Semua sudah hadir</h2>
          </section>
        ) : daftarBelum.length === 0 ? (
          <p className={s.info}>Tidak ada nama yang cocok.</p>
        ) : (
          <ul className={s.daftar} aria-label="Belum hadir">
            {daftarBelum.map((id) => {
              const o = cariOrang(id);
              return (
                <li key={id} className={s.orang}>
                  <Avatar inisial={o.inisial} nama={o.panggilan} />
                  <span className={s.teks}>
                    <span className={s.nama}>{o.panggilan}</span>
                    <span className={s.info}>{o.departemen}</span>
                  </span>
                  <button type="button" className={s.catat} onClick={() => catat(id)} aria-label={`Catat hadir ${o.panggilan}`}>Catat hadir</button>
                </li>
              );
            })}
          </ul>
        )
      ) : (
        <>
          <p className={s.info}>{A.petunjukBatal}</p>
          {daftarHadir.length === 0 ? (
            <p className={s.info}>Tidak ada nama yang cocok.</p>
          ) : (
            <ul className={s.daftar} aria-label="Hadir">
              {daftarHadir.map((c) => {
                const o = cariOrang(c.orang);
                return (
                  <li key={c.orang}>
                    <button type="button" className={s.orangTombol} onClick={() => setBatal(c.orang)} aria-label={`${o.nama}, ${c.jam}, ${c.cara}. Batalkan hadir`}>
                      <Avatar inisial={o.inisial} nama={o.nama} />
                      <span className={s.teks}>
                        <span className={s.nama}>{o.nama}</span>
                        <span className={s.info}>{c.jam} · {c.cara}</span>
                      </span>
                      <Ikon nama="check-circle" className={s.ikonSukses} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {urungkan ? (
        <div className={s.toast} role="status">
          <Ikon nama="check-circle" className={s.ikonSukses} />
          <span className={s.toastPesan}>{cariOrang(urungkan).panggilan} dicatat hadir</span>
          <button type="button" className={s.toastAksi} onClick={urung}>Urungkan</button>
        </div>
      ) : null}

      <SheetPilihSesi terbuka={sheetSesi} onTutup={() => setSheetSesi(false)} />
      <Sheet
        terbuka={batal !== null}
        onTutup={() => setBatal(null)}
        judul={`Batalkan hadir ${yangBatal?.panggilan ?? ""}?`}
        varian="konfirmasi"
        aksi={
          <>
            <Tombol varian="danger" penuh onClick={konfirmasiBatal}>Batalkan hadir</Tombol>
            <Tombol varian="quiet" penuh onClick={() => setBatal(null)}>Kembali</Tombol>
          </>
        }
      >
        <p className={s.konfirmasiIsi}>{yangBatal?.panggilan} kembali ke Belum hadir.</p>
      </Sheet>
    </div>
  );
}

export const AbsenSesiHadir = () => <AbsenSesi awal="hadir" />;
export const AbsenSesiPilihSesi = () => <AbsenSesi awal="pilih-sesi" />;
export const AbsenSesiDicatat = () => <AbsenSesi awal="dicatat" />;
export const AbsenSesiBatalkan = () => <AbsenSesi awal="batalkan" />;
export const AbsenSesiSemuaHadir = () => <AbsenSesi awal="semua" />;
export const AbsenSesiKosong = () => <AbsenSesi awal="kosong" />;
export const AbsenSesiMemuat = () => <AbsenSesi awal="memuat" />;
export const AbsenSesiOffline = () => <AbsenSesi awal="offline" />;
export const AbsenSesiUtama = () => <AbsenSesi />;
