"use client";

import Link from "next/link";
import { BERANDA_INTERN, TUGAS_INTERN, type TugasIntern } from "../../../data/peran";
import { cariOrang } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Avatar, Ikon, KeadaanKosong, Tombol, TombolTautan, TopBar, useToast } from "../../../ui";
import { app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { RP } from "../bersama/rute-peran";
import { BarisIkon, Kicker, Ringkasan, gabung } from "./Bersama";
import { BERANDA_INTERN_DESAIN, DETAIL_POS_BINGO } from "./data-lokal";
import { aturTugas, useToko } from "./toko";
import s from "./karbon-intern.module.css";

/* [82958] Intern · Tugasku, [83138] belum ada tugas, [83062] Detail tugas. */

const KELOMPOK_HARI: { hari: 2 | 3; label: string }[] = [
  { hari: 2, label: "Hari 2  ·  Rabu 6 Jan" },
  { hari: 3, label: "Hari 3  ·  Kamis 7 Jan" },
];

function BarisTugas({ t, selesai }: { t: TugasIntern; selesai: boolean }) {
  return (
    <div className={s.tugas}>
      <div className={s.tugasBaris}>
        <button type="button" role="checkbox" aria-checked={selesai} aria-label={`Selesai: ${t.judul}`} className={s.centang} onClick={() => aturTugas(t.id, !selesai)}>
          <span className={s.kotak} aria-hidden>{selesai ? <Ikon nama="check" ukuran={16} /> : null}</span>
        </button>
        <Link href={app(`${RP.internTugas}/${t.id}`)} className={s.tugasTautan} data-selesai={selesai}>
          <span>{t.judul} · {t.jam}</span>
          <Ikon nama="caret-right" className={s.panah} />
        </Link>
      </div>
      <p className={s.tugasInfo}>{t.keterangan}</p>
    </div>
  );
}

export function Tugasku({ kosong }: { kosong?: boolean }) {
  const { tugas } = useToko();
  const kembali = app(RP.beranda);
  if (kosong) {
    return (
      <>
        <TopBar judul="Tugasku" kembaliKe={kembali} />
        <KeadaanKosong ikon="clipboard-text" judul="Belum ada tugas" isi="Panitia belum membagi tugas untukmu hari ini. Cek lagi nanti atau tanya koordinatormu." />
      </>
    );
  }
  const selesai = TUGAS_INTERN.filter((t) => tugas[t.id]).length;
  return (
    <>
      <TopBar judul="Tugasku" kembaliKe={kembali} />
      <div className={s.layar}>
        <Ringkasan hitungan={`${selesai} dari ${TUGAS_INTERN.length} selesai`} nilai={selesai / TUGAS_INTERN.length} label="Tugas selesai" keterangan="Dibagi oleh panitia. Centang setelah selesai." />
        {KELOMPOK_HARI.map((k) => (
          <section key={k.hari} className={s.grup} aria-label={k.label}>
            <Kicker>{k.label}</Kicker>
            <div className={s.daftar}>
              {TUGAS_INTERN.filter((t) => t.hari === k.hari).map((t) => <BarisTugas key={t.id} t={t} selesai={Boolean(tugas[t.id])} />)}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

export function DetailTugas({ id }: { id: string }) {
  const { tugas } = useToko();
  const toast = useToast();
  const t = TUGAS_INTERN.find((x) => x.id === id);
  const kembali = app(RP.internTugas);
  if (!t) {
    return (
      <>
        <TopBar judul="Detail tugas" kembaliKe={kembali} />
        <KeadaanKosong ikon="clipboard-text" judul="Tugas tidak ditemukan" isi="Buka lagi dari daftar Tugasku." aksi={<TombolTautan href={kembali} varian="secondary">Buka Tugasku</TombolTautan>} />
      </>
    );
  }
  const bingo = t.id === BERANDA_INTERN.tugasBerikutnya.tugas;
  const d = BERANDA_INTERN.detailTugas;
  const selesai = Boolean(tugas[t.id]);
  const koor = cariOrang(BERANDA_INTERN_DESAIN.koordinator.orang);

  const tandai = () => {
    aturTugas(t.id, true);
    toast(`${t.judul} selesai`);
  };

  return (
    <>
      <TopBar judul="Detail tugas" kembaliKe={kembali} />
      <div className={s.layar}>
        <span className={s.chipAbu}>
          <Ikon nama={selesai ? "check-circle" : "clock"} />
          {selesai ? "Selesai" : d.status}
        </span>
        <h2 className={teks.heading1}>{t.judul}</h2>
        {bingo ? <p className={gabung(teks.bodyS, s.redup)}>{DETAIL_POS_BINGO.peran}</p> : null}
        <div className={s.daftar}>
          {bingo ? (
            <>
              <BarisIkon ikon={{ ui: "clock" }} judul={DETAIL_POS_BINGO.waktu} sub={DETAIL_POS_BINGO.kumpul} />
              <BarisIkon ikon={{ ui: "map-pin" }} judul={DETAIL_POS_BINGO.tempat} sub={DETAIL_POS_BINGO.pos} />
            </>
          ) : (
            <>
              <BarisIkon ikon={{ ui: "clock" }} judul={t.jam} sub={`Hari ${t.hari}`} />
              <BarisIkon ikon={{ ui: "map-pin" }} judul={t.keterangan} />
            </>
          )}
        </div>
        {bingo ? (
          <section className={s.kartu} aria-label="Yang dikerjakan">
            <Kicker>Yang dikerjakan</Kicker>
            <ul className={s.butir}>
              {d.dikerjakan.map((x) => <li key={x}>{x}</li>)}
            </ul>
          </section>
        ) : null}
        <section className={gabung(s.kartu)} aria-label="Koordinator" style={{ gap: 12 }}>
          <Kicker>Koordinator</Kicker>
          <div className={s.orang}>
            <Avatar inisial={koor.inisial} nama={koor.panggilan} />
            <span className={s.barisTeks}>
              <span className={teks.title}>{koor.panggilan}</span>
              <span className={gabung(teks.bodyS, s.redup)}>{BERANDA_INTERN_DESAIN.koordinator.sub}</span>
            </span>
          </div>
        </section>
        <Tombol penuh disabled={selesai} onClick={tandai}>{d.aksi}</Tombol>
      </div>
    </>
  );
}

export const InternTugasku = () => <Tugasku />;
export const InternTugaskuKosong = () => <Tugasku kosong />;
export const InternDetailTugas = ({ param }: PropsLayar) => <DetailTugas id={param.id} />;
