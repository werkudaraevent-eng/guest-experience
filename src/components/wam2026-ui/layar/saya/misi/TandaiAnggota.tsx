"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Orang } from "../../../data";
import { teks } from "../../../theme/Tema";
import { Avatar, Ikon, Tombol } from "../../../ui";
import { RUTE, app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { TopBarMisi, gabung } from "./bersama";
import { ambilTag, simpanTag } from "./alur";
import { calonKelompokLain, cariKelompok, cariMisi, modeTandai, temanSekelompok, type ModeTandai } from "./data-lokal";
import s from "./misi.module.css";

/* Pilihan awal seperti frame: [24709] 8 dari 9 (Raka belum), [34514] Bagas, [24780] Ayu dan Citra. */
function awal(mode: ModeTandai, teman: Orang[]): string[] {
  if (mode === "semua") return teman.filter((o) => o.id !== "raka").map((o) => o.id);
  if (mode === "dua") return ["bagas"];
  return ["ayu", "citra"];
}

const SALIN: Record<ModeTandai, { judul: string; isi: string; hitung: string }> = {
  semua: { judul: "Tandai teman sekelompok", isi: "Pilih semua teman sekelompok. Semua harus tampak di foto.", hitung: "TAG SEMUA ANGGOTA" },
  dua: { judul: "Tandai teman sekelompok", isi: "Pilih teman sekelompok yang ada di foto. Mereka dapat pemberitahuan dan bisa melepas tag.", hitung: "TAG 2 TEMAN" },
  lain: { judul: "Tandai dua rekan dari kelompok lain", isi: "Pilih dua orang dari dua kelompok yang berbeda. Mereka dapat pemberitahuan dan bisa melepas tag.", hitung: "TAG 2 DARI KELOMPOK LAIN" },
};

/**
 * Langkah 2 dari 3. Kelompok penuh [24709], dua teman sekelompok [34514], dua rekan dari kelompok lain [24780].
 * Lanjut aktif bila syarat tag terpenuhi; pilihan disimpan untuk Periksa sebelum kirim.
 */
export function TandaiAnggota({ param, idMisi }: PropsLayar & { idMisi?: string }) {
  const router = useRouter();
  const id = idMisi ?? param.id;
  const misi = cariMisi(id);
  const mode = misi ? modeTandai(misi) : null;
  const daftar = mode === "lain" ? calonKelompokLain() : temanSekelompok();
  const [pilih, setPilih] = useState<string[]>(() => (mode ? ambilTag(id) ?? awal(mode, daftar) : []));
  if (!misi || !mode) return null;

  const target = mode === "semua" ? daftar.length : 2;
  const orangPilih = pilih.map((p) => daftar.find((o) => o.id === p)!).filter(Boolean);
  const sama = mode === "lain" && orangPilih.length === 2 && orangPilih[0].kelompok === orangPilih[1].kelompok;
  const sah = pilih.length === target && !sama;
  const penuh = mode !== "semua" && pilih.length >= target;

  const ubah = (o: Orang) => setPilih((p) => (p.includes(o.id) ? p.filter((x) => x !== o.id) : [...p, o.id]));
  const catatan = mode === "semua"
    ? "Semua anggota kelompok perlu tampak dan ditandai."
    : sama
      ? "Ganti salah satu supaya kelompoknya berbeda."
      : pilih.length < target
        ? `Tandai ${target - pilih.length} ${mode === "lain" ? "rekan" : "teman"} lagi untuk lanjut.`
        : "";
  const lanjut = () => {
    simpanTag(id, pilih);
    router.push(app(`${RUTE.detailMisi(id)}/periksa`));
  };

  return (
    <div>
      <TopBarMisi judul="Tandai anggota" gear />
      <div className={s.kepala}>
        <p className={gabung(teks.kicker, s.kickerPrimary)}>LANGKAH 2 DARI 3</p>
        <h2 className={teks.heading1}>{SALIN[mode].judul}</h2>
        <p className={gabung(teks.bodyM, s.redup)}>{SALIN[mode].isi}</p>
      </div>
      {sama ? (
        <div className={s.bannerGalat} role="alert">
          <Ikon nama="warning-circle" />
          <p className={teks.bodyS}>{`${orangPilih[0].panggilan} dan ${orangPilih[1].panggilan} sama-sama dari ${cariKelompok(orangPilih[0].kelompok!).nama}. Pilih dua orang dari kelompok yang berbeda.`}</p>
          <button type="button" className={gabung(teks.titleS, s.ganti)} onClick={() => setPilih((p) => p.slice(0, 1))}>Ganti</button>
        </div>
      ) : null}
      <div className={s.hitung}>
        <span className={gabung(teks.label, s.redup)}>{SALIN[mode].hitung}</span>
        <span className={teks.label} aria-live="polite">{`${pilih.length} dari ${target} dipilih`}</span>
      </div>
      <ul className={s.daftarOrang}>
        {daftar.map((o) => {
          const dipilih = pilih.includes(o.id);
          const info = mode === "lain" ? cariKelompok(o.kelompok!).nama : o.departemen;
          return (
            <li key={o.id}>
              <button type="button" role="checkbox" aria-checked={dipilih} aria-label={`${o.panggilan}, ${info}`} className={s.barisOrang} disabled={!dipilih && penuh} onClick={() => ubah(o)}>
                <Avatar inisial={o.inisial} nama={o.panggilan} ukuran={36} />
                <span className={s.kolomSyarat}>
                  <span className={teks.title}>{o.panggilan}</span>
                  <span className={gabung(teks.bodyS, s.redup)}>{info}</span>
                </span>
                <span className={s.centang} data-pilih={dipilih} aria-hidden>{dipilih ? <Ikon nama="check" ukuran={16} /> : null}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className={s.bawah}>
        <Tombol penuh disabled={!sah} onClick={lanjut}>Lanjut ke ringkasan</Tombol>
        {catatan ? <p className={gabung(teks.bodyS, s.catatanBawah)}>{catatan}</p> : null}
      </div>
    </div>
  );
}
