"use client";

import { useState } from "react";
import { KARAOKE_LIVE, KARAOKE_TOTAL_SUARA, KARAOKE_URUTAN, type StatusPenampilan } from "../../../data/game-karaoke";
import { cariKelompok } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Ikon, Tombol, TopBar, useToast, type IconName } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { BannerLokal, Bilah, formatSisa, keDetik, Lencana } from "./Bersama";
import { KARAOKE_TEKS_KENDALI } from "./data-lokal";
import s from "./kendali-a.module.css";

/*
 * Panitia · Karaoke · A01 Kendali live (75783), A01b BOD belum lengkap (75917), A01c Semua penampilan selesai (76055).
 * State lokal: +30 detik menambah sisa, Tutup vote kelompok ini menutup penampilan aktif lalu tombol utama
 * berganti jadi Buka vote penampilan berikutnya (catatan panitia 76278). Setelah penampilan 6 ditutup,
 * Tutup sesi dan simpan hasil ke Award Night aktif.
 */

type AwalKaraoke = "bod-belum-lengkap" | "selesai";
type Penampilan = { status: StatusPenampilan; suara: number; penonton: number; bod: string };

const IKON_STATUS: Record<StatusPenampilan, { ikon: IconName; kelas: string; label: string }> = {
  selesai: { ikon: "check-circle", kelas: s.warnaSukses, label: "Selesai" },
  "sedang-dinilai": { ikon: "timer", kelas: s.warnaPrimary, label: "Sedang dinilai" },
  berikutnya: { ikon: "hourglass-medium", kelas: s.warnaRedup, label: "Berikutnya" },
  menunggu: { ikon: "hourglass-medium", kelas: s.warnaRedup, label: "Menunggu giliran" },
};

function awalAntrean(awal?: AwalKaraoke): Penampilan[] {
  return KARAOKE_URUTAN.map((u, i) => {
    if (awal === "selesai") return { status: "selesai", suara: u.suaraAkhir, penonton: u.penonton, bod: u.bodMenilai };
    const live = KARAOKE_LIVE.status[i];
    if (live.status === "sedang-dinilai") {
      return { status: live.status, suara: KARAOKE_LIVE.suara, penonton: KARAOKE_LIVE.penonton, bod: awal === "bod-belum-lengkap" ? KARAOKE_LIVE.bodBelumLengkap.bodMenilai : KARAOKE_LIVE.bodMenilai };
    }
    return { status: live.status, suara: u.suaraAkhir, penonton: u.penonton, bod: u.bodMenilai };
  });
}

function teksStatus(p: Penampilan): string {
  if (p.status === "selesai" || p.status === "sedang-dinilai") return `${IKON_STATUS[p.status].label} · ${p.suara} dari ${p.penonton} penonton · BOD ${p.bod}`;
  return IKON_STATUS[p.status].label;
}

export function KendaliKaraoke({ awal }: PropsLayar & { awal?: AwalKaraoke }) {
  const toast = useToast();
  const [antrean, setAntrean] = useState<Penampilan[]>(() => awalAntrean(awal));
  const [aktif, setAktif] = useState(awal === "selesai" ? 5 : KARAOKE_LIVE.urutan - 1);
  const [voteTerbuka, setVoteTerbuka] = useState(awal !== "selesai");
  const [sisa, setSisa] = useState(keDetik(KARAOKE_LIVE.sisa));
  const [tersimpan, setTersimpan] = useState(false);

  const semuaSelesai = antrean.every((p) => p.status === "selesai");
  const p = antrean[aktif];
  const urutan = KARAOKE_URUTAN[aktif];
  const kelompok = cariKelompok(urutan.kelompok);
  const bodLengkap = p.bod.startsWith("2 ");
  const persen = Math.round((p.suara / p.penonton) * 100);

  const tutupVote = () => {
    if (!bodLengkap) {
      toast(KARAOKE_LIVE.bodBelumLengkap.teks, "galat");
      return;
    }
    const akhir = { ...p, status: "selesai" as const, suara: urutan.suaraAkhir };
    setAntrean((a) => a.map((x, i) => (i === aktif ? akhir : x)));
    setVoteTerbuka(false);
    toast(`Vote Kelompok ${kelompok.nama} ditutup`);
  };

  const bukaBerikutnya = () => {
    const n = aktif + 1;
    if (n >= antrean.length) return;
    setAntrean((a) => a.map((x, i): Penampilan => {
      const u = KARAOKE_URUTAN[i];
      if (i === n) return { status: "sedang-dinilai", suara: 0, penonton: u.penonton, bod: u.bodMenilai };
      if (i === n + 1) return { ...x, status: "berikutnya" };
      return x;
    }));
    setAktif(n);
    setVoteTerbuka(true);
    setSisa(KARAOKE_TEKS_KENDALI.jendelaDetik);
    toast(`Vote Kelompok ${cariKelompok(KARAOKE_URUTAN[n].kelompok).nama} dibuka`);
  };

  const simpanSesi = () => {
    setTersimpan(true);
    toast("Hasil Karaoke Battle tersimpan ke Award Night");
  };

  return (
    <div className={s.layar}>
      <TopBar judul="Kendali Karaoke Battle" kembaliKe={app(RP.gameMisi)} />
      <div className={s.isi}>
        {semuaSelesai ? (
          <BannerLokal jenis="sukses">{KARAOKE_TOTAL_SUARA.teks}</BannerLokal>
        ) : (
          <section className={s.kartu} aria-labelledby="penampilan-aktif">
            <h2 id="penampilan-aktif" className={`${teks.kicker} ${s.eyebrow}`}>PENAMPILAN AKTIF · URUTAN {urutan.urutan} DARI {KARAOKE_URUTAN.length}</h2>
            <div className={s.timAktif}>
              <Lencana id={urutan.kelompok} />
              <span className={s.barisTeks}>
                <span className={s.nama}>Kelompok {kelompok.nama}</span>
                <span className={s.teksRedup}>{voteTerbuka ? `Vote dibuka · sisa ${formatSisa(sisa)}` : "Vote ditutup"}</span>
              </span>
            </div>
            <div className={s.indikator}>
              <div className={s.ubin}>
                <span className={s.labelKecil}>Penonton</span>
                <span className={s.angka28}>{p.suara} dari {p.penonton}</span>
                <span className={s.teksRedup}>{persen}%</span>
              </div>
              <div className={s.ubin}>
                <span className={s.labelKecil}>BOD</span>
                <span className={s.angka28}>{p.bod}</span>
                <span className={s.statusKecil}>
                  <Ikon nama={bodLengkap ? "check-circle" : "hourglass-medium"} ukuran={16} className={bodLengkap ? s.warnaSukses : s.warnaRedup} />
                  {bodLengkap ? "Lengkap" : "Belum lengkap"}
                </span>
              </div>
            </div>
            {!bodLengkap && voteTerbuka ? <BannerLokal jenis="peringatan">{KARAOKE_LIVE.bodBelumLengkap.teks}</BannerLokal> : null}
            <Bilah persen={persen} label="Suara penonton masuk" />
            <div className={s.aksi}>
              <Tombol varian="secondary" penuh disabled={!voteTerbuka} onClick={() => { setSisa((d) => d + 30); toast("Vote ditambah 30 detik", "info"); }}>+30 detik</Tombol>
              {voteTerbuka ? (
                <Tombol penuh onClick={tutupVote}>Tutup vote kelompok ini</Tombol>
              ) : (
                <Tombol penuh onClick={bukaBerikutnya}>Buka vote penampilan berikutnya</Tombol>
              )}
            </div>
          </section>
        )}

        <h2 className={s.subjudul}>Antrean {KARAOKE_URUTAN.length} kelompok</h2>
        <ol className={s.daftar}>
          {antrean.map((x, i) => {
            const u = KARAOKE_URUTAN[i];
            const st = IKON_STATUS[x.status];
            return (
              <li key={u.kelompok} className={s.urutan} data-aktif={x.status === "sedang-dinilai" ? "true" : undefined} aria-current={x.status === "sedang-dinilai" ? "step" : undefined}>
                <span className={s.nomorUrutan} aria-hidden>{u.urutan}</span>
                <Lencana id={u.kelompok} />
                <span className={s.urutanTeks}>
                  <span className={s.nama}>Kelompok {cariKelompok(u.kelompok).nama}</span>
                  <span className={s.urutanStatus}><Ikon nama={st.ikon} ukuran={16} className={st.kelas} />{teksStatus(x)}</span>
                </span>
              </li>
            );
          })}
        </ol>

        <Tombol penuh disabled={!semuaSelesai || tersimpan} onClick={simpanSesi}>Tutup sesi dan simpan hasil ke Award Night</Tombol>
        <p className={s.catatan}>{semuaSelesai ? KARAOKE_TEKS_KENDALI.nilaiTersembunyi : KARAOKE_TEKS_KENDALI.aktifSetelah}</p>
        <p className={s.catatan}>{KARAOKE_TEKS_KENDALI.hanyaMenghitung}</p>
      </div>
    </div>
  );
}

/** 75917 A01b: BOD 1 dari 2. */
export const KendaliKaraokeBodBelum = (p: PropsLayar) => <KendaliKaraoke {...p} awal="bod-belum-lengkap" />;
/** 76055 A01c: semua penampilan selesai. */
export const KendaliKaraokeSelesai = (p: PropsLayar) => <KendaliKaraoke {...p} awal="selesai" />;
