"use client";

import { AWARD_NIGHT_PESERTA } from "../../../data/klasemen";
import { cariKelompok } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Ikon, LencanaKelompok, TopBar } from "../../../ui";
import { RUTE, app } from "../../rute";
import { Status } from "./bagian";
import { JUMLAH_TAHAP, URUTAN_GAME, angka, hasilKomponen, namaKelompok, namaKomponen, nomorGame, tahapMenunggu } from "./data-lokal";
import { IkonListChecks } from "./ikon-lokal";
import s from "./klasemen.module.css";

function BarisKelompok({ label, kelompok, poin }: { label: string; kelompok: Parameters<typeof cariKelompok>[0]; poin: number }) {
  return (
    <div className={s.barisKelompok}>
      <LencanaKelompok kelompok={cariKelompok(kelompok)} />
      <span className={s.teksBlok}>
        <span className={`${teks.label} ${s.redup}`}>{label}</span>
        <span className={teks.title}>{namaKelompok(kelompok)}</span>
      </span>
      <span className={`${teks.title} ${s.poin}`}>{angka(poin)} poin</span>
    </div>
  );
}

/**
 * Frame 79229 · Klasemen P01b saat Award Night. Tahap dibuka satu per satu oleh panitia (aba-aba MC);
 * peserta hanya melihat. `dibuka` = jumlah tahap yang sudah tampil (desain: 2 dari 5).
 */
export function AwardNightPeserta({ dibuka = 2 }: { dibuka?: number }) {
  const a = AWARD_NIGHT_PESERTA;
  const gameDibuka = URUTAN_GAME.slice(0, Math.min(dibuka, URUTAN_GAME.length));
  return (
    <>
      <TopBar judul="Klasemen WAM" kembaliKe={app(RUTE.saya)} />
      <div className={s.isi}>
        <div className={s.barisStatus} style={{ flexDirection: "column" }}>
          <Status nada="primary" ikon="timer">{a.status}</Status>
          <Status ikon={<IkonListChecks />}>{`${dibuka} dari ${JUMLAH_TAHAP} tahap dibuka`}</Status>
        </div>
        <p className={`${teks.bodyS} ${s.redup}`}>{a.petunjuk}</p>

        {gameDibuka.map((id) => {
          const h = hasilKomponen(id);
          const judul = `Game ${nomorGame(id)} · ${namaKomponen(id)}`;
          return (
            <section key={id} className={s.kartu} aria-label={`${judul}, sudah dibuka`}>
              <div className={s.teksBlok} style={{ gap: 8 }}>
                <h2 className={`${teks.kicker} ${s.redup}`}>{judul}</h2>
                <Status nada="sukses" ikon="check-circle">Sudah dibuka</Status>
              </div>
              <BarisKelompok label="Juara" kelompok={h.juara.kelompok} poin={h.juara.poin} />
              <div className={s.garis} aria-hidden />
              <BarisKelompok label={`Kelompokmu · ke-${h.kelompokmu.peringkat} dari ${h.kelompokmu.dari}`} kelompok={h.kelompokmu.kelompok} poin={h.kelompokmu.poin} />
            </section>
          );
        })}

        {tahapMenunggu(dibuka).map((t) => (
          <section key={t.judul} className={s.kartu} aria-label={`${t.judul}, belum dibuka`}>
            <div className={s.barisKelompok}>
              <span className={s.ikonKecil} aria-hidden><Ikon nama="lock-simple" /></span>
              <span className={s.teksBlok}>
                <h2 className={teks.title}>{t.judul}</h2>
                <span className={`${teks.bodyS} ${s.redup}`}>{t.tahap}</span>
              </span>
            </div>
            <span className={`${s.keadaan} ${teks.bodyS}`}>
              <Ikon nama="hourglass-medium" ukuran={16} />
              {a.labelMenunggu}
            </span>
          </section>
        ))}
      </div>
    </>
  );
}
