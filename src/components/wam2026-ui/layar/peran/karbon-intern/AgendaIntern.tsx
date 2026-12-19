"use client";

import { useState } from "react";
import { EVENT, HARI, sesiHari } from "../../../data/agenda";
import { JADWAL_KRU_HARI_2 } from "../../../data/peran";
import { statusSesi } from "../../../data/keadaan";
import { useDemo } from "../../../shell/Demo";
import { teks } from "../../../theme/Tema";
import { ChipJenis, ChipStatus, Ikon, TabSegmen } from "../../../ui";
import { Kicker, gabung } from "./Bersama";
import { AGENDA_INTERN_H2, type BarisAgendaIntern } from "./data-lokal";
import s from "./karbon-intern.module.css";

/*
 * [82781] Intern · Agenda lengkap, Hari 2: jadwal kru ikut tampil. Hari lain memakai agenda peserta
 * (data/agenda.ts) karena desain hanya menggambar Hari 2.
 */

type NomorTab = "1" | "2" | "3" | "4";

function BarisAgenda({ b }: { b: BarisAgendaIntern }) {
  return (
    <li className={s.barisAgenda}>
      <div className={s.waktu}>
        <span className={gabung(s.jam, b.status === "selesai" && s.redup)}>{b.jam}</span>
        <span className={s.cuaca}><Ikon nama={b.ikon} />{b.suhu}°C</span>
      </div>
      <div className={s.kartuAgenda} data-status={b.status}>
        <p className={gabung(teks.title, s.judulAgenda)}>{b.judul}</p>
        <p className={gabung(teks.bodyS, s.redup)}>{b.tempat}</p>
        <div className={s.chips}>
          {b.status !== "terjadwal" ? <ChipStatus status={b.status} /> : null}
          <ChipJenis>{b.jenis}</ChipJenis>
          {b.tugasmu ? <ChipJenis>Tugasmu</ChipJenis> : null}
        </div>
      </div>
    </li>
  );
}

export function AgendaIntern() {
  const { keadaan } = useDemo();
  const [hari, setHari] = useState<NomorTab>("2");
  const n = Number(hari);
  const baris: BarisAgendaIntern[] =
    n === 2
      ? AGENDA_INTERN_H2
      : sesiHari(n).map((x) => {
          const st = statusSesi(x, keadaan);
          return { jam: x.mulai, judul: x.judul, tempat: x.tempat, ikon: x.cuaca?.ikon ?? "cloud", suhu: x.cuaca?.suhu ?? 0, status: st === "mendatang" ? "terjadwal" : st, jenis: x.jenis, tugasmu: false };
        });
  const tanggal = HARI.find((h) => h.nomor === n)?.tanggal ?? JADWAL_KRU_HARI_2.judul;

  return (
    <div className={s.layar}>
      <header className={s.sapaan}>
        <Kicker>{EVENT.headerLabel}  ·  Agenda lengkap</Kicker>
        <h1 className={teks.displayM}>{tanggal}</h1>
        <p className={gabung(teks.bodyS, s.redup)}>{JADWAL_KRU_HARI_2.teks}</p>
      </header>
      <TabSegmen label="Pilih hari" pilihan={(["1", "2", "3", "4"] as NomorTab[]).map((h) => ({ nilai: h, label: `Hari ${h}` }))} nilai={hari} onPilih={setHari} />
      <ol className={s.butir} style={{ gap: 12 }} aria-label={`Agenda ${tanggal}`}>
        {baris.map((b) => <BarisAgenda key={`${b.jam}-${b.judul}`} b={b} />)}
      </ol>
    </div>
  );
}

export const InternAgenda = () => <AgendaIntern />;
