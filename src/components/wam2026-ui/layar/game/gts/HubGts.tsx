"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { GTS_LAYAR, GTS_RINGKAS_PARALAYANG_SESI_1, GTS_SESI, GTS_STATUS_PARALAYANG_SESI_1, type StatusMainGts } from "../../../data/game-gts";
import { cariKelompok, cariOrang } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Ikon, IkonTombol, KeadaanGalat, Tombol, TombolTautan, type IconName } from "../../../ui";
import { RUTE, app } from "../../rute";
import { RUTE_GTS, TEKS_LOKAL } from "./alur";
import s from "./hub-gts.module.css";

/*
 * P02 Hub 2 sesi (73732), P02b Belum dibuka (74537), P02c Foto belum terunduh (74604). Halaman 20.
 * Kepala game krem (hero-bg), kartu Sesi 1 dan Sesi 2 di "Perjalanan hari ini", tab bar Agenda menyala.
 */

export type KeadaanHub = "dibuka" | "belum-dibuka" | "foto-belum-terunduh";

const IKON_STATUS: Record<StatusMainGts, { ikon: IconName; kelas: string }> = {
  selesai: { ikon: "check-circle", kelas: s.sukses },
  "menunggu-sinkron": { ikon: "cloud-slash", kelas: s.peringatan },
  "belum-main": { ikon: "hourglass-medium", kelas: s.redup },
  "tidak-ikut": { ikon: "calendar-check", kelas: s.redup },
};

const URUTAN_KETERANGAN: { status: StatusMainGts; jumlah: number }[] = [
  { status: "selesai", jumlah: GTS_RINGKAS_PARALAYANG_SESI_1.selesai },
  { status: "menunggu-sinkron", jumlah: GTS_RINGKAS_PARALAYANG_SESI_1.menungguSinkron },
  { status: "belum-main", jumlah: GTS_RINGKAS_PARALAYANG_SESI_1.belumMain },
  { status: "tidak-ikut", jumlah: GTS_RINGKAS_PARALAYANG_SESI_1.tidakIkut },
];

function StatusSesi({ dibuka, label }: { dibuka: boolean; label: string }) {
  return (
    <span className={`${s.status} ${dibuka ? s.statusDibuka : s.statusTutup}`}>
      <Ikon nama={dibuka ? "timer" : "clock"} />
      <span className={teks.label}>{label}</span>
    </span>
  );
}

function AnggotaTim() {
  return (
    <ul className={s.anggota} aria-label="Status main anggota Kelompok Paralayang">
      {GTS_STATUS_PARALAYANG_SESI_1.map(({ idOrang, status }) => {
        const o = cariOrang(idOrang);
        const st = IKON_STATUS[status];
        return (
          <li key={idOrang} className={s.orang}>
            <span className={s.avatarBungkus}>
              <span className={s.avatar} aria-hidden>{o.inisial}</span>
              <span className={`${s.lencanaStatus} ${st.kelas}`}>
                <Ikon nama={st.ikon} ukuran={16} label={TEKS_LOKAL.statusLabel[status]} />
              </span>
            </span>
            <span className={teks.bodyS}>{o.panggilan}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function HubGts({ keadaan = "dibuka" }: { keadaan?: KeadaanHub }) {
  const router = useRouter();
  const [mencoba, setMencoba] = useState(false);
  const kelompok = cariKelompok("paralayang");
  const sesi1 = GTS_SESI[0];
  const sesi2 = GTS_SESI[1];
  const dibuka = keadaan !== "belum-dibuka";
  const layar = dibuka ? GTS_LAYAR.berlangsung : GTS_LAYAR["belum-dibuka"];
  const fotoBelum = keadaan === "foto-belum-terunduh";

  const cobaLagi = () => {
    setMencoba(true);
    window.setTimeout(() => router.push(app(RUTE_GTS.hub)), 1200);
  };

  return (
    <div className={s.layar}>
      <header className={s.kepala}>
        <div className={s.barisAtas}>
          <IkonTombol ikon="caret-left" label="Kembali" href={app(RUTE.agenda)} />
          <span className={s.pilKelompok}>Kelompok {kelompok.nama}</span>
        </div>
        <p className={`${teks.kicker} ${s.eyebrow}`}>SHAPING TOMORROW  ·  GUESS THE SPOT</p>
        <h1 className={`${teks.numeralXl} ${s.judul}`}>{layar.judul}</h1>
        <p className={`${teks.titleS} ${s.ringkas}`}>{dibuka ? layar.chip : layar.teks}</p>
      </header>

      <div className={s.isi}>
        {fotoBelum ? (
          <div className={s.galat}>
            <KeadaanGalat
              judul="Foto sesi belum terunduh"
              isi="Sambungkan internet sebentar, misalnya di stasiun, lalu coba lagi."
              aksi={<Tombol memuat={mencoba} onClick={cobaLagi}>Coba lagi</Tombol>}
            />
          </div>
        ) : null}

        <h2 className={teks.heading3}>Perjalanan hari ini</h2>

        <div className={s.linimasa}>
          <section className={s.kartu} aria-labelledby="gts-sesi-1">
            <p className={`${teks.kicker} ${s.redup}`}>{sesi1.label}</p>
            <h3 id="gts-sesi-1" className={teks.heading3}>{sesi1.spot}</h3>
            <p className={`${teks.bodyS} ${s.redup}`}>{sesi1.kapan}</p>
            <p className={`${teks.bodyS} ${s.redup}`}>{sesi1.ringkas}</p>
            <StatusSesi dibuka={dibuka} label={dibuka ? GTS_LAYAR.berlangsung.chip : GTS_LAYAR["belum-dibuka"].chip} />
            {dibuka ? (
              <>
                <AnggotaTim />
                <ul className={s.keterangan}>
                  {URUTAN_KETERANGAN.map(({ status, jumlah }) => (
                    <li key={status} className={teks.bodyS}>
                      <span className={IKON_STATUS[status].kelas}><Ikon nama={IKON_STATUS[status].ikon} ukuran={16} /></span>
                      {TEKS_LOKAL.statusLabel[status]} {jumlah}
                    </li>
                  ))}
                </ul>
                <p className={`${teks.bodyS} ${s.redup}`}>{GTS_RINGKAS_PARALAYANG_SESI_1.teksHub}</p>
                {fotoBelum ? (
                  <Tombol penuh disabled>Mulai sesi 1</Tombol>
                ) : (
                  <TombolTautan penuh href={app(RUTE_GTS.pembuka)}>Mulai sesi 1</TombolTautan>
                )}
              </>
            ) : null}
          </section>

          <section className={s.kartu} aria-labelledby="gts-sesi-2">
            <p className={`${teks.kicker} ${s.redup}`}>{sesi2.label}</p>
            <h3 id="gts-sesi-2" className={teks.heading3}>{sesi2.spot}</h3>
            <p className={`${teks.bodyS} ${s.redup}`}>{TEKS_LOKAL.sesi2Kapan}</p>
            <p className={`${teks.bodyS} ${s.redup}`}>{sesi2.ringkas}</p>
            <StatusSesi dibuka={false} label={GTS_LAYAR["belum-dibuka"].chip} />
          </section>
        </div>

        {!dibuka ? <p className={`${teks.bodyS} ${s.redup}`}>{GTS_LAYAR["belum-dibuka"].catatan}</p> : null}

        <div className={s.caraMain}>
          <TombolTautan varian="quiet" href={app(RUTE_GTS.pembukaRincian)}>Cara main dan poin</TombolTautan>
        </div>
      </div>
    </div>
  );
}

export const HubGtsDibuka = () => <HubGts keadaan="dibuka" />;
export const HubGtsBelumDibuka = () => <HubGts keadaan="belum-dibuka" />;
export const HubGtsFotoBelumTerunduh = () => <HubGts keadaan="foto-belum-terunduh" />;
