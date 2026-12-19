"use client";

import { useCallback, useState } from "react";
import { GTS_ATURAN_TINGKAT, GTS_SPOT_SESI_1, type TingkatGts } from "../../../data/game-gts";
import { BarisDaftar, Ikon, Sheet, TabSegmen, TopBar } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { Pil } from "./Bersama";
import { GTS_SLOT_SESI_2, GTS_TEKS_KENDALI } from "./data-lokal";
import s from "./kendali-a.module.css";

/*
 * Panitia · Guess the Spot · A02 Foto sesi (74890). Tab Sesi 1 dan Sesi 2, 5 slot siap per sesi.
 * Foto slot: potongan KV WAM sebagai contoh (catatan 75021); foto asli disiapkan panitia.
 * Baris Poin dan target membuka sheet tabel poin bawaan (draf) dari data GTS.
 */

const labelTingkat = (t: TingkatGts) => (t === "bonus" ? "Tingkat bonus" : `Tingkat ${t}`);
const POSISI_FOTO = ["20% 30%", "45% 60%", "70% 40%", "30% 80%", "85% 20%"];

export function FotoSesiSpot(_: PropsLayar) {
  const [sesi, setSesi] = useState<"1" | "2">("1");
  const [poinTerbuka, setPoinTerbuka] = useState(false);
  const tutup = useCallback(() => setPoinTerbuka(false), []);
  const slot: { tingkat: TingkatGts; keping: number; jawaban: string }[] = sesi === "1" ? GTS_SPOT_SESI_1 : GTS_SLOT_SESI_2;

  return (
    <div className={s.layar}>
      <TopBar judul="Foto sesi" kembaliKe={app(RP.kendaliSpot)} />
      <div className={s.isi}>
        <TabSegmen label="Pilih sesi" nilai={sesi} onPilih={setSesi} pilihan={[{ nilai: "1", label: "Sesi 1" }, { nilai: "2", label: "Sesi 2" }]} />
        <div className={s.kepalaSesi}>
          <h2 className={s.nama}>Sesi {sesi} · Spot Batu</h2>
          <span>{slot.length} dari 5 slot</span>
        </div>
        <ul className={s.daftar} aria-label={`Slot foto Sesi ${sesi}`}>
          {slot.map((x, i) => (
            <li key={String(x.tingkat)} className={s.slot}>
              <img
                className={s.slotFoto}
                src={i === 0 && sesi === "1" ? "/dev/wam2026-ui/gts-alun-alun.jpg" : "/dev/wam2026-ui/kv-shaping-tomorrow.jpg"}
                style={{ objectPosition: POSISI_FOTO[i] }}
                width={48}
                height={48}
                alt=""
              />
              <span className={s.barisTeks}>
                <span className={s.nama}>{labelTingkat(x.tingkat)} · {x.keping} keping</span>
                <span className={s.teksRedup}>{x.jawaban}</span>
              </span>
              <Pil nada="sukses" ikon="check-circle">Siap</Pil>
            </li>
          ))}
        </ul>
        <BarisDaftar ikon="target" judul="Poin dan target" info="Angka bawaan, masih draf" onClick={() => setPoinTerbuka(true)} />
        <p className={s.catatan}>{GTS_TEKS_KENDALI.catatanFoto}</p>
      </div>

      <Sheet terbuka={poinTerbuka} onTutup={tutup} judul="Poin dan target" varian="formulir">
        <p className={s.teksRedup}>Angka bawaan, masih draf</p>
        <table className={s.tabelPoin}>
          <thead>
            <tr><th scope="col">Tingkat</th><th scope="col">Target</th><th scope="col">Susun</th><th scope="col">Tebak</th></tr>
          </thead>
          <tbody>
            {GTS_ATURAN_TINGKAT.map((a) => (
              <tr key={String(a.tingkat)}>
                <th scope="row">{labelTingkat(a.tingkat)} · {a.keping} keping</th>
                <td>{a.target}</td>
                <td>+{a.susunCepat} / +{a.susunLewat}</td>
                <td>+{a.tebakBenar}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={s.rincianItem}><Ikon nama="info" ukuran={16} className={s.warnaRedup} /><span className={s.teksRedup}>Diubah admin di Admin game, tab Guess the Spot.</span></p>
      </Sheet>
    </div>
  );
}
