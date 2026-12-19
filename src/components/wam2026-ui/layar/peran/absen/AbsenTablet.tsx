"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cariOrang } from "../../../data/orang";
import { ABSEN_SESI_PANITIA, ABSEN_TABLET, type CatatanHadir } from "../../../data/peran";
import { useDemo } from "../../../shell/Demo";
import { Ikon, IkonTombol, Tombol, TombolTautan, type IconName } from "../../../ui";
import { app } from "../../rute";
import { LayarLebar } from "../bersama/LayarLebar";
import { RP } from "../bersama/rute-peran";
import {
  ABSEN_BELUM_DIBUKA, ABSEN_DITUTUP, GALAT_KAMERA, INFO_SESI_TABLET, OFFLINE_TABLET, PERLU_DIKETAHUI, PETUNJUK_KAMERA,
  WAJAH, WAJAH_TERDAFTAR, type JenisGalatKamera, type Kotak, type Wajah,
} from "./data-lokal";
import s from "./absen-tablet.module.css";

/*
 * Absen mode tablet 1180 x 820 (halaman 28, frame 42590 sampai 43652). Tidak memakai kamera asli:
 * area kamera digambar seperti desain (bidang warna, elips kepala dan badan), kotak wajah dan nama dari data.
 * Alur: Mulai, Pilih sesi, Pindai, Selesai (Tutup absen), Ringkasan sesi. Catat manual dari panel atau galat.
 */

export type AwalTablet =
  | "mulai" | "pilih-sesi" | "pindai" | "banyak-wajah" | "tidak-dikenali" | "belum-yakin" | "tidak-ada-wajah"
  | "belum-dibuka" | "ditutup" | JenisGalatKamera | "offline" | "catat-manual" | "tutup-absen" | "ringkasan";

type KeadaanKamera = "tiga-wajah" | "banyak-wajah" | "tidak-dikenali" | "belum-yakin" | "tidak-ada-wajah" | "belum-dibuka" | "ditutup" | JenisGalatKamera | "offline";
type StatusAbsen = "dibuka" | "belum dibuka" | "ditutup";
type Dialog = "sesi" | "manual" | "tutup" | null;

const T = ABSEN_TABLET;
const NAMA_SESI = "Pemaparan departemen";
const JAM_CADANGAN = "08.20";

const kameraAwal = (awal: AwalTablet): KeadaanKamera => {
  switch (awal) {
    case "banyak-wajah": case "tidak-dikenali": case "belum-yakin": case "tidak-ada-wajah":
    case "belum-dibuka": case "ditutup": case "offline":
    case "izin-ditolak": case "browser": case "kamera-dipakai": case "kamera-tidak-ada":
      return awal;
    default:
      return "tiga-wajah";
  }
};
const statusAwal = (awal: AwalTablet): StatusAbsen => (awal === "belum-dibuka" ? "belum dibuka" : awal === "ditutup" || awal === "ringkasan" ? "ditutup" : "dibuka");
const hadirAwal = (awal: AwalTablet) => (awal === "belum-dibuka" ? ABSEN_BELUM_DIBUKA.hadir : awal === "ditutup" ? ABSEN_DITUTUP.hadir : T.hadir);
const baruAwal = (awal: AwalTablet): CatatanHadir[] =>
  awal === "belum-dibuka" ? [] : awal === "offline" ? OFFLINE_TABLET.antre.map((a) => ({ orang: a.orang, jam: a.jam, cara: "antre" })) : [...T.baruSaja];
const dialogAwal = (awal: AwalTablet): Dialog => (awal === "pilih-sesi" ? "sesi" : awal === "catat-manual" ? "manual" : awal === "tutup-absen" ? "tutup" : null);

const gayaKotak = ([x, y, w, h]: Kotak): CSSProperties => ({ left: x, top: y, width: w, height: h });

function labelOrang(id: string) {
  const o = cariOrang(id);
  return o.peranLain.includes("bod") ? `${o.nama} · BOD` : o.nama;
}

/* ---------------------------------- Bagian kecil ---------------------------------- */

function Avatar40({ id }: { id: string }) {
  const o = cariOrang(id);
  return <span className={s.avatar} aria-hidden>{o.inisial}</span>;
}

function DialogTablet({ judul, onTutup, lebar, ikon, tutupBerikon = true, children }: {
  judul: string; onTutup: () => void; lebar: number; ikon?: IconName; tutupBerikon?: boolean; children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const idJudul = useId();
  // onTutup dibuat ulang tiap render; simpan di ref supaya fokus tidak direbut saat mengetik di Cari nama.
  const tutupRef = useRef(onTutup);
  useEffect(() => { tutupRef.current = onTutup; });
  useEffect(() => {
    const pemicu = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const tekan = (e: KeyboardEvent) => { if (e.key === "Escape") tutupRef.current(); };
    document.addEventListener("keydown", tekan);
    return () => { document.removeEventListener("keydown", tekan); pemicu?.focus?.(); };
  }, []);
  return (
    <div className={s.scrim} onClick={onTutup}>
      <div ref={ref} className={s.dialog} style={{ width: lebar }} role="dialog" aria-modal="true" aria-labelledby={idJudul} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className={s.dialogKepala}>
          {ikon ? <span className={s.dialogIkon} aria-hidden><Ikon nama={ikon} ukuran={32} /></span> : null}
          <h2 id={idJudul} className={s.dialogJudul}>{judul}</h2>
          {tutupBerikon ? <IkonTombol ikon="x" label="Tutup" onClick={onTutup} /> : null}
        </div>
        {children}
      </div>
    </div>
  );
}

function PilihSesiKotak({ info, onBuka, lebar }: { info: string; onBuka: () => void; lebar?: boolean }) {
  return (
    <button type="button" className={s.pilihSesi} data-lebar={lebar ? "true" : undefined} aria-haspopup="dialog" onClick={onBuka} aria-label={`Sesi: ${NAMA_SESI}, ${info}. Pilih sesi`}>
      <Ikon nama="clock" className={s.redup} />
      <span className={s.pilihTeks}>
        <span className={s.judulSesi}>{NAMA_SESI}</span>
        <span className={s.infoSesi}>{info}</span>
      </span>
      <Ikon nama="caret-down" className={s.redup} />
    </button>
  );
}

function WajahDiKamera({ w }: { w: Wajah }) {
  const kenal = w.jenis === "dikenali" || w.jenis === "sudah-hadir";
  const ikon: IconName =
    w.jenis === "membaca" ? "hourglass-medium" : w.jenis === "belum-terdaftar" ? "user" : w.jenis === "menunggu" ? "cloud-slash" : kenal ? "check-circle" : "warning-circle";
  const teks =
    w.jenis === "dikenali" ? labelOrang(w.orang ?? "") :
    w.jenis === "sudah-hadir" ? `${cariOrang(w.orang ?? "").nama} · sudah hadir` :
    w.jenis === "membaca" ? "Membaca wajah" :
    w.jenis === "belum-terdaftar" ? "Belum terdaftar" :
    w.jenis === "belum-yakin" ? "Belum yakin" :
    w.jenis === "menunggu" ? "Menunggu sinyal" : "Tidak dikenali";
  return (
    <>
      <span className={s.elips} data-warna={w.warna} style={gayaKotak(w.badan)} aria-hidden />
      <span className={s.elips} data-warna={w.warna} style={gayaKotak(w.kepala)} aria-hidden />
      <span className={s.kotakWajah} data-kenal={kenal ? "true" : undefined} style={gayaKotak(w.kotak)} aria-hidden />
      <span className={s.labelWajah} data-jenis={w.jenis} style={{ left: w.label.x, top: w.label.y, width: w.label.w }}>
        <Ikon nama={ikon} />
        <span>{teks}</span>
      </span>
    </>
  );
}

function KartuKeadaan({ ikon, judul, isi, children }: { ikon: IconName; judul: string; isi: string; children: ReactNode }) {
  return (
    <div className={s.kartuKeadaan} role="status">
      <span className={s.ikonKeadaan} aria-hidden><Ikon nama={ikon} ukuran={40} /></span>
      <h2 className={s.judulKeadaan}>{judul}</h2>
      <p className={s.isiKeadaan}>{isi}</p>
      <div className={s.tombolKeadaan}>{children}</div>
    </div>
  );
}

function AngkaKartu({ caption, angka, dari }: { caption: string; angka: number; dari: string }) {
  return (
    <section className={s.kartuAngka} aria-label={caption}>
      <p className={s.caption}>{caption}</p>
      <p className={s.angkaBaris}>
        <span className={s.angka56}>{angka}</span>
        <span className={s.dari}>{dari}</span>
      </p>
    </section>
  );
}

function BarisOrang({ id, aksi }: { id: string; aksi?: ReactNode }) {
  const o = cariOrang(id);
  return (
    <li className={s.barisOrang}>
      <Avatar40 id={id} />
      <span className={s.teks}>
        <span className={s.nama}>{o.nama}</span>
        <span className={s.info}>{o.departemen}</span>
      </span>
      {aksi}
    </li>
  );
}

/* ---------------------------------- Layar ---------------------------------- */

export function AbsenTablet({ awal = "mulai" }: { awal?: AwalTablet }) {
  const { jam } = useDemo();
  const [tahap, setTahap] = useState<"mulai" | "pindai" | "ringkasan">(awal === "mulai" ? "mulai" : awal === "ringkasan" ? "ringkasan" : "pindai");
  const [kamera, setKamera] = useState<KeadaanKamera>(kameraAwal(awal));
  const [status, setStatus] = useState<StatusAbsen>(statusAwal(awal));
  const [dialog, setDialog] = useState<Dialog>(dialogAwal(awal));
  const [hadir, setHadir] = useState(hadirAwal(awal));
  const [baru, setBaru] = useState<CatatanHadir[]>(() => baruAwal(awal));
  const [dicatat, setDicatat] = useState<string[]>([]);
  const [depan, setDepan] = useState(true);
  const [cari, setCari] = useState("");
  const akar = useRef<HTMLDivElement>(null);

  const info = `${INFO_SESI_TABLET} · ${status}`;
  const belumHadir = ABSEN_SESI_PANITIA.belumHadir.filter((id) => !dicatat.includes(id));
  const tutupDialog = () => { setDialog(null); setCari(""); };
  const bukaManual = () => { if (status !== "belum dibuka") setDialog("manual"); };

  const catat = (id: string) => {
    setDicatat((d) => [...d, id]);
    setHadir((h) => Math.min(T.total, h + 1));
    setBaru((b) => [{ orang: id, jam: jam || JAM_CADANGAN, cara: "manual" }, ...b]);
  };

  const layarPenuh = () => {
    const el = akar.current;
    if (typeof document === "undefined" || !el) return;
    if (document.fullscreenElement) void document.exitFullscreen?.();
    else void el.requestFullscreen?.().catch(() => undefined);
  };

  const mulai = () => {
    setKamera(status === "belum dibuka" ? "belum-dibuka" : status === "ditutup" ? "ditutup" : "tiga-wajah");
    setTahap("pindai");
  };
  const pilihSesi = () => {
    tutupDialog();
    if (tahap === "ringkasan") { setKamera("ditutup"); setTahap("pindai"); }
  };
  const selesai = () => {
    if (status === "dibuka") setDialog("tutup");
    else if (status === "ditutup") setTahap("ringkasan");
    else setTahap("mulai");
  };
  const tutupAbsen = () => {
    setStatus("ditutup");
    setDialog(null);
    setTahap("ringkasan");
  };

  const q = cari.trim().toLowerCase();
  const daftarManual = q ? belumHadir.filter((id) => cariOrang(id).nama.toLowerCase().includes(q)) : belumHadir.slice(0, 5);

  const dialogEl =
    dialog === "sesi" ? (
      <DialogTablet judul="Pilih sesi" onTutup={tutupDialog} lebar={520}>
        <p className={s.catatanDialog}>Hanya sesi dengan absen menyala. Sesi lain tidak muncul di sini.</p>
        <button type="button" className={s.sesiDipilih} aria-pressed="true" onClick={pilihSesi}>
          <span className={s.pilihTeks}>
            <span className={s.judulSesi}>{NAMA_SESI}</span>
            <span className={s.infoSesi}>{info}</span>
          </span>
          <Ikon nama="check" className={s.ikonPrimary} />
        </button>
      </DialogTablet>
    ) : dialog === "manual" ? (
      <DialogTablet judul="Catat manual" onTutup={tutupDialog} lebar={640}>
        <p className={s.lead16}>Untuk yang wajahnya belum terdaftar atau tidak terbaca.</p>
        <label className={s.medan}>
          <span className={s.labelMedan}>Nama</span>
          <input className={s.input} type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama" />
        </label>
        {daftarManual.length ? (
          <ul className={s.daftar} aria-label="Belum hadir">
            {daftarManual.map((id) => (
              <BarisOrang key={id} id={id} aksi={
                <button type="button" className={s.catatKecil} onClick={() => catat(id)} aria-label={`Catat hadir ${cariOrang(id).nama}`}>Catat hadir</button>
              } />
            ))}
          </ul>
        ) : (
          <p className={s.catatanDialog}>{belumHadir.length ? "Tidak ada nama yang cocok." : "Semua sudah hadir"}</p>
        )}
        <p className={s.catatanDialog}>Ketik nama untuk mempersempit daftar.</p>
      </DialogTablet>
    ) : dialog === "tutup" ? (
      <DialogTablet judul="Tutup absen sesi ini?" onTutup={tutupDialog} lebar={520} ikon="lock-simple" tutupBerikon={false}>
        <p className={s.lead18}>Kamera berhenti mencatat. Catat manual masih bisa untuk koreksi.</p>
        <div className={s.duaTombol}>
          <Tombol varian="quiet" onClick={tutupDialog}>Batal</Tombol>
          <Tombol onClick={tutupAbsen}>Tutup absen</Tombol>
        </div>
      </DialogTablet>
    ) : null;

  /* ---------- Mulai ---------- */
  if (tahap === "mulai") {
    return (
      <LayarLebar jenis="tablet" label="Absen mode tablet" kembaliKe={app(RP.absen)}>
        <div ref={akar} className={s.akar} data-tahap="mulai">
          <div className={s.kiri}>
            <p className={s.kickerMerah}>ABSEN WAJAH</p>
            <h1 className={s.judul36}>Absen mode tablet</h1>
            <p className={s.lead18}>Tablet ini mengenali wajah peserta yang sudah terdaftar di WG People dan mencatat hadir. Beberapa wajah bisa sekaligus.</p>
            <div className={s.barisAngka}>
              <AngkaKartu caption="WAJAH TERDAFTAR" angka={WAJAH_TERDAFTAR} dari={`dari ${T.total} peserta`} />
              <AngkaKartu caption="HADIR" angka={hadir} dari={`dari ${T.total}`} />
            </div>
            <section className={s.kartu} aria-label="Yang perlu diketahui">
              <p className={s.caption}>YANG PERLU DIKETAHUI</p>
              <ul className={s.butir}>
                {PERLU_DIKETAHUI.map((b) => (
                  <li key={b}><Ikon nama="info" className={s.redup} /><span>{b}</span></li>
                ))}
              </ul>
            </section>
          </div>
          <section className={s.kartuMulai} aria-label="Mulai absen">
            <p className={s.caption}>SESI</p>
            <PilihSesiKotak info={info} onBuka={() => setDialog("sesi")} />
            <p className={s.caption} id="tablet-kamera">KAMERA</p>
            <div className={s.segmen} role="radiogroup" aria-labelledby="tablet-kamera">
              <button type="button" role="radio" aria-checked={depan} onClick={() => setDepan(true)}>Kamera depan</button>
              <button type="button" role="radio" aria-checked={!depan} onClick={() => setDepan(false)}>Kamera belakang</button>
            </div>
            <Tombol penuh onClick={mulai}>Mulai</Tombol>
            <TombolTautan varian="quiet" penuh href={app(RP.absen)}>Kembali ke Absen sesi</TombolTautan>
          </section>
          {dialogEl}
        </div>
      </LayarLebar>
    );
  }

  /* ---------- Ringkasan ---------- */
  if (tahap === "ringkasan") {
    const lewatManual = T.ringkasan.lewatManual + dicatat.length;
    const hadirRingkas = T.ringkasan.hadir + dicatat.length;
    const separuh = Math.ceil(belumHadir.length / 2);
    const kolom = [belumHadir.slice(0, separuh), belumHadir.slice(separuh)].filter((k) => k.length);
    return (
      <LayarLebar jenis="tablet" label="Absen mode tablet" kembaliKe={app(RP.absen)}>
        <div ref={akar} className={s.akar} data-tahap="ringkasan">
          <header className={s.kepalaRingkasan}>
            <div className={s.teksRingkasan}>
              <p className={s.kickerMerah}>SESI SELESAI</p>
              <h1 className={s.judul36}>Ringkasan sesi</h1>
              <p className={s.infoRingkasan}>{NAMA_SESI} · {INFO_SESI_TABLET} · ditutup</p>
            </div>
            <Tombol varian="secondary" className={s.tombol200} onClick={() => setDialog("sesi")}>Pilih sesi lain</Tombol>
            <Tombol className={s.tombol200} onClick={() => setDialog("manual")}>Catat manual</Tombol>
          </header>
          <div className={s.empatAngka}>
            <AngkaKartu caption="HADIR" angka={hadirRingkas} dari={`dari ${T.total}`} />
            <AngkaKartu caption="LEWAT WAJAH" angka={T.ringkasan.lewatWajah} dari="orang" />
            <AngkaKartu caption="LEWAT CATAT MANUAL" angka={lewatManual} dari="orang" />
            <AngkaKartu caption="BELUM HADIR" angka={belumHadir.length} dari="orang" />
          </div>
          <section className={s.kartu} aria-label="Belum hadir">
            <p className={s.caption}>BELUM HADIR · {belumHadir.length}</p>
            {kolom.length ? (
              <div className={s.duaKolom}>
                {kolom.map((k, i) => (
                  <ul key={i} className={s.daftar}>
                    {k.map((id) => <BarisOrang key={id} id={id} />)}
                  </ul>
                ))}
              </div>
            ) : (
              <p className={s.infoRingkasan}>Semua sudah hadir</p>
            )}
          </section>
          {dialogEl}
        </div>
      </LayarLebar>
    );
  }

  /* ---------- Pindai ---------- */
  const persen = Math.round((hadir / T.total) * 100);
  const wajah = kamera in WAJAH ? WAJAH[kamera as keyof typeof WAJAH] : [];
  const petunjuk = kamera in PETUNJUK_KAMERA ? PETUNJUK_KAMERA[kamera as keyof typeof PETUNJUK_KAMERA] : null;
  const galat = kamera in GALAT_KAMERA ? GALAT_KAMERA[kamera as JenisGalatKamera] : null;
  const offline = kamera === "offline";

  return (
    <LayarLebar jenis="tablet" label="Absen mode tablet" kembaliKe={app(RP.absen)}>
      <div ref={akar} className={s.akar} data-tahap="pindai">
        <div className={s.kolomKamera}>
          <div className={s.atas}>
            <PilihSesiKotak info={info} onBuka={() => setDialog("sesi")} lebar />
            <button type="button" className={s.pilKamera} onClick={() => setDepan((d) => !d)} aria-label={`${depan ? "Kamera depan" : "Kamera belakang"}. Ganti kamera`}>
              <Ikon nama="camera" className={s.redup} />
              <span>{depan ? "Kamera depan" : "Kamera belakang"}</span>
            </button>
          </div>

          <div className={s.kamera} role="img" aria-label={`Pratinjau kamera${wajah.length ? `, ${wajah.length} wajah` : ""}`} data-tengah={galat || kamera === "belum-dibuka" || kamera === "ditutup" ? "true" : undefined}>
            {wajah.map((w, i) => <WajahDiKamera key={i} w={w} />)}
            {offline ? (
              <div className={s.bannerSinyal} role="status">
                <Ikon nama="cloud-slash" className={s.ikonPeringatan} />
                <span className={s.teks}>
                  <span className={s.nama}>{OFFLINE_TABLET.judul}</span>
                  <span className={s.infoSesi}>{OFFLINE_TABLET.isi}</span>
                </span>
              </div>
            ) : null}
            {petunjuk ? (
              <p className={s.petunjuk} role="status">
                <Ikon nama={kamera === "tidak-ada-wajah" ? "user" : "warning-circle"} className={s.redup} />
                <span>{petunjuk}</span>
              </p>
            ) : null}
            {kamera === "belum-dibuka" ? (
              <KartuKeadaan ikon="clock" judul={ABSEN_BELUM_DIBUKA.judul} isi={ABSEN_BELUM_DIBUKA.isi}>
                <Tombol varian="secondary" penuh onClick={() => setDialog("sesi")}>Pilih sesi</Tombol>
              </KartuKeadaan>
            ) : kamera === "ditutup" ? (
              <KartuKeadaan ikon="lock-simple" judul={ABSEN_DITUTUP.judul} isi={ABSEN_DITUTUP.isi}>
                <Tombol varian="secondary" penuh onClick={() => setDialog("sesi")}>Pilih sesi</Tombol>
                <Tombol penuh onClick={bukaManual}>Catat manual</Tombol>
              </KartuKeadaan>
            ) : galat ? (
              <KartuKeadaan ikon="camera-slash" judul={galat.judul} isi={galat.isi}>
                <Tombol varian="secondary" penuh onClick={() => setKamera("tiga-wajah")}>Coba lagi</Tombol>
                <Tombol penuh onClick={bukaManual}>Catat manual</Tombol>
              </KartuKeadaan>
            ) : null}
          </div>

          <section className={s.kartuBaru} aria-label="Baru saja">
            <p className={s.caption}>BARU SAJA</p>
            {baru.length ? (
              <ul className={s.daftarBaru}>
                {baru.slice(0, offline ? 3 : 4).map((b) => (
                  <li key={`${b.orang}-${b.jam}`}>
                    <Avatar40 id={b.orang} />
                    <span className={s.teks}>
                      <span className={s.nama}>{cariOrang(b.orang).nama}</span>
                      <span className={s.info}>{b.cara === "antre" ? `${b.jam} · antre` : b.jam}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={s.infoSesi}>Belum ada yang dicatat</p>
            )}
          </section>
        </div>

        <aside className={s.panel} aria-label="Kendali absen">
          <section className={s.kartuHadir} aria-label="Hadir">
            <p className={s.caption}>HADIR</p>
            <p className={s.angkaBaris}>
              <span className={s.angka72}>{hadir}</span>
              <span className={s.dari}>dari {T.total}</span>
            </p>
            <div className={s.bilah} role="progressbar" aria-label="Peserta hadir" aria-valuemin={0} aria-valuemax={T.total} aria-valuenow={hadir}>
              <span style={{ width: `max(8px, ${persen}%)` }} />
            </div>
            <p className={s.infoSesi}>{persen}% peserta · {NAMA_SESI}</p>
            {offline ? (
              <p className={s.peringatan}><Ikon nama="cloud-slash" className={s.ikonPeringatan} />{OFFLINE_TABLET.menunggu} wajah menunggu sinyal</p>
            ) : null}
          </section>
          <Tombol penuh disabled={status === "belum dibuka"} onClick={bukaManual}>Catat manual</Tombol>
          {status === "belum dibuka" ? <p className={s.info}>{ABSEN_BELUM_DIBUKA.catatanManual}</p> : null}
          <Tombol varian="secondary" penuh onClick={layarPenuh}>Layar penuh</Tombol>
          <Tombol varian="secondary" penuh onClick={() => setDepan((d) => !d)}>{depan ? "Pakai kamera belakang" : "Pakai kamera depan"}</Tombol>
          <span className={s.spasi} />
          <Tombol varian="quiet" penuh onClick={selesai}>Selesai</Tombol>
        </aside>
        {dialogEl}
      </div>
    </LayarLebar>
  );
}

export const AbsenTabletMulai = () => <AbsenTablet awal="mulai" />;
export const AbsenTabletPilihSesi = () => <AbsenTablet awal="pilih-sesi" />;
export const AbsenTabletPindai = () => <AbsenTablet awal="pindai" />;
export const AbsenTabletBanyakWajah = () => <AbsenTablet awal="banyak-wajah" />;
export const AbsenTabletTidakDikenali = () => <AbsenTablet awal="tidak-dikenali" />;
export const AbsenTabletBelumYakin = () => <AbsenTablet awal="belum-yakin" />;
export const AbsenTabletTidakAdaWajah = () => <AbsenTablet awal="tidak-ada-wajah" />;
export const AbsenTabletBelumDibuka = () => <AbsenTablet awal="belum-dibuka" />;
export const AbsenTabletDitutup = () => <AbsenTablet awal="ditutup" />;
export const AbsenTabletIzinDitolak = () => <AbsenTablet awal="izin-ditolak" />;
export const AbsenTabletBrowser = () => <AbsenTablet awal="browser" />;
export const AbsenTabletKameraDipakai = () => <AbsenTablet awal="kamera-dipakai" />;
export const AbsenTabletKameraTidakAda = () => <AbsenTablet awal="kamera-tidak-ada" />;
export const AbsenTabletOffline = () => <AbsenTablet awal="offline" />;
export const AbsenTabletCatatManual = () => <AbsenTablet awal="catat-manual" />;
export const AbsenTabletTutupAbsen = () => <AbsenTablet awal="tutup-absen" />;
export const AbsenTabletRingkasan = () => <AbsenTablet awal="ringkasan" />;
