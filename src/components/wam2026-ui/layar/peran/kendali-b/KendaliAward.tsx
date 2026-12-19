"use client";

import { useState } from "react";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, Tombol, TopBar, useToast } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { Dialog } from "./Dialog";
import { KENDALI, STATUS_AWAL, TAHAP, type StatusTahap, type Tahap } from "./data-lokal";
import s from "./kendali-b.module.css";

/*
 * 24 Award Night, panitia. 79959 A02 Kendali layar Award Night (tahap 1 dibuka, tahap 2 tampil) dan
 * 80063 A02b Konfirmasi buka tahap 3. Tiap tahap dibuka berurutan dan tidak bisa ditutup lagi.
 */

const CHIP: Record<StatusTahap, { nada: "sukses" | "bahaya" | "netral"; ikon: "check-circle" | "monitor" | "lock-simple"; label: string }> = {
  "sudah-dibuka": { nada: "sukses", ikon: "check-circle", label: "Sudah dibuka" },
  "sedang-tampil": { nada: "bahaya", ikon: "monitor", label: "Sedang tampil" },
  terkunci: { nada: "netral", ikon: "lock-simple", label: "Terkunci" },
};

export function KendaliAward({ konfirmasi = false }: { konfirmasi?: boolean }) {
  const toast = useToast();
  const [status, setStatus] = useState<StatusTahap[]>(STATUS_AWAL);
  const berikut = status.indexOf("terkunci");
  const [dialog, setDialog] = useState(konfirmasi);
  const tahapBerikut: Tahap | undefined = berikut >= 0 ? TAHAP[berikut] : undefined;

  const buka = () => {
    if (berikut < 0 || !tahapBerikut) return;
    setStatus((st) => st.map((x, i) => (i === berikut ? "sedang-tampil" : x === "sedang-tampil" ? "sudah-dibuka" : x)));
    setDialog(false);
    toast(`${tahapBerikut.nomor === 5 ? "Grand Reveal" : tahapBerikut.judul} tampil di layar besar dan HP peserta.`);
  };

  return (
    <div className={s.layar}>
      <TopBar judul={KENDALI.judul} kembaliKe={app(RP.finalisasiAward)} />
      <div className={s.isi}>
        <span className={s.statusHijau}><Ikon nama="check-circle" ukuran={20} />{KENDALI.status}</span>
        <p className={`${teks.bodyS} ${s.redup}`}>{KENDALI.petunjuk}</p>

        {TAHAP.map((t, i) => {
          const st = status[i];
          const c = CHIP[st];
          return (
            <section key={t.nomor} className={s.butir} data-aktif={st === "sedang-tampil" ? "true" : undefined} aria-label={`Tahap ${t.nomor}, ${t.judul}, ${c.label}`}>
              <div className={s.tahapKepala}>
                <span className={s.nomorTahap} aria-hidden>{t.nomor}</span>
                <div>
                  <p className={`${teks.label} ${s.redup}`}>Tahap {t.nomor}</p>
                  <h2 className={teks.title}>{t.judul}</h2>
                </div>
              </div>
              <Chip nada={c.nada} ikon={c.ikon}>{c.label}</Chip>
              {st === "sudah-dibuka" ? <p className={`${teks.bodyS} ${s.redup}`}>{KENDALI.juara(t)}</p> : null}
              {st === "sedang-tampil" ? <p className={`${teks.bodyS} ${s.redup}`}>{KENDALI.tampil(t)}</p> : null}
              {st === "terkunci" && t.keterangan ? <p className={`${teks.bodyS} ${s.redup}`}>{t.keterangan}</p> : null}
              {st === "terkunci" && i === berikut ? (
                <Tombol penuh onClick={() => setDialog(true)}>{KENDALI.tombol(t)}</Tombol>
              ) : st === "terkunci" ? (
                <p className={`${teks.bodyS} ${s.redup}`}>{KENDALI.syarat(t)}</p>
              ) : null}
            </section>
          );
        })}

        <p className={`${teks.bodyS} ${s.catatan}`}>{KENDALI.catatanMisi}</p>
      </div>

      {tahapBerikut ? (
        <Dialog
          terbuka={dialog}
          onTutup={() => setDialog(false)}
          judul={KENDALI.konfirmasiJudul(tahapBerikut)}
          isi={KENDALI.konfirmasiTeks(tahapBerikut)}
          aksi={
            <>
              <Tombol penuh onClick={buka}>{KENDALI.aksi}</Tombol>
              <Tombol varian="quiet" penuh onClick={() => setDialog(false)}>{KENDALI.batal}</Tombol>
            </>
          }
        />
      ) : null}
    </div>
  );
}

export const KendaliAwardUtama = () => <KendaliAward />;
export const KendaliAwardKonfirmasi = () => <KendaliAward konfirmasi />;
