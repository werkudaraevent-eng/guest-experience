"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { TingkatGts } from "../../../data/game-gts";
import { teks } from "../../../theme/Tema";
import { Ikon } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { app } from "../../rute";
import { FOTO_TINGKAT, JEDA_JAWABAN, RUTE_GTS, aturanTingkat, jawabanContoh, simpanJawaban, spotTingkat } from "./alur";
import { tingkatDariParam } from "./puzzle";
import s from "./tebak-gts.module.css";

/*
 * P06a Tebak (90754), P06b Tebakan benar (90773), P06c Tebakan salah (90799). Halaman 20.
 * Empat pilihan, satu kali jawab. Sesudah menjawab: pilihan benar hijau "Benar", pilihan salah merah "Salah"
 * dan jawaban yang benar hijau "Jawaban". Desain tanpa tombol lanjut, jadi layar pindah sendiri ke Hasil tingkat.
 */

export type JawabanAwal = "benar" | "salah" | null;

const pilihanAwal = (t: TingkatGts, awal: JawabanAwal): string | null => (awal === null ? null : jawabanContoh(t, awal === "benar"));

export function TebakGts({ tingkat, awal = null }: { tingkat: TingkatGts; awal?: JawabanAwal }) {
  const router = useRouter();
  const spot = spotTingkat(tingkat);
  const aturan = aturanTingkat(tingkat);
  const foto = FOTO_TINGKAT[String(tingkat)];
  const [dipilih, setDipilih] = useState<string | null>(() => pilihanAwal(tingkat, awal));
  const sudah = dipilih !== null;
  const benar = dipilih === spot.jawaban;

  useEffect(() => {
    if (!dipilih) return;
    simpanJawaban(tingkat, dipilih);
    const tujuan = tingkat === "bonus" ? RUTE_GTS.rangkuman : tingkat === 4 ? RUTE_GTS.tawaranBonus(benar ? "benar" : "salah") : RUTE_GTS.hasil(tingkat, benar);
    const id = window.setTimeout(() => router.push(app(tujuan)), JEDA_JAWABAN);
    return () => window.clearTimeout(id);
  }, [dipilih, benar, tingkat, router]);

  return (
    <div className={s.layar}>
      <div className={s.judul}>
        <p className={`${teks.kicker} ${s.redup}`}>{tingkat === "bonus" ? "TINGKAT BONUS" : `TINGKAT ${tingkat}`} · FOTO UTUH</p>
        <h1 className={teks.mont28}>Foto ini di mana?</h1>
        <p className={`${teks.bodyM} ${s.redup}`}>Satu kali jawab. Benar +{aturan.tebakBenar}.</p>
      </div>

      <img className={s.foto} src={foto.src} alt="Foto spot yang sudah tersusun utuh" width={358} height={280} style={{ objectPosition: foto.posisi }} />

      <fieldset className={s.pilihan} disabled={sudah}>
        <legend className={s.sr}>Pilih nama tempat</legend>
        {spot.pilihan.map((p) => {
          const tandaBenar = sudah && p === spot.jawaban;
          const tandaSalah = sudah && p === dipilih && !benar;
          const kelas = tandaBenar ? s.benar : tandaSalah ? s.salah : "";
          return (
            <button key={p} type="button" className={`${s.opsi} ${kelas}`} aria-pressed={p === dipilih} onClick={() => setDipilih((d) => d ?? p)}>
              <span className={`${teks.title} ${s.nama}`}>{p}</span>
              {tandaBenar ? (
                <span className={s.tanda}><Ikon nama="check" ukuran={20} /><span className={teks.titleS}>{p === dipilih ? "Benar" : "Jawaban"}</span></span>
              ) : tandaSalah ? (
                <span className={s.tanda}><Ikon nama="x" ukuran={20} /><span className={teks.titleS}>Salah</span></span>
              ) : null}
            </button>
          );
        })}
      </fieldset>
      <p className={s.sr} role="status">{sudah ? (benar ? `Benar, ${spot.jawaban}` : `Salah. Jawabannya ${spot.jawaban}`) : ""}</p>
    </div>
  );
}

/** P06a: `tebak/:tingkat`. */
export function TebakGtsLayar({ param }: PropsLayar) {
  const t = tingkatDariParam(param.tingkat) ?? 1;
  return <TebakGts key={String(t)} tingkat={t} />;
}

/** P06b: `tebak/:tingkat/benar`. */
export function TebakGtsBenar({ param }: PropsLayar) {
  const t = tingkatDariParam(param.tingkat) ?? 1;
  return <TebakGts key={String(t)} tingkat={t} awal="benar" />;
}

/** P06c: `tebak/:tingkat/salah`. */
export function TebakGtsSalah({ param }: PropsLayar) {
  const t = tingkatDariParam(param.tingkat) ?? 2;
  return <TebakGts key={String(t)} tingkat={t} awal="salah" />;
}
