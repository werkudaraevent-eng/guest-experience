"use client";

import { useState } from "react";
import { WAHANA_TINJAUAN_PANITIA } from "../../../data/game-wahana";
import { cariKelompok, cariOrang } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, IkonTombol, KeadaanKosong, LencanaKelompok, Tombol, TopBar, useToast } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { ANTREAN_WAHANA, FOTO_WAHANA, cariWahana, namaKelompok, type KirimanWahana } from "./data-lokal";
import s from "./kendali-b.module.css";

/*
 * 23 Wahana, panitia. 78784 A01 Antrean tinjauan: foto ragu dengan foto profil pemegang slot di sebelahnya.
 * Tombol pengatur di kanan atas membuka Status wahana dan slot (78904).
 */

const T = WAHANA_TINJAUAN_PANITIA;

export function TinjauanWahana() {
  const toast = useToast();
  const [antrean, setAntrean] = useState<KirimanWahana[]>(ANTREAN_WAHANA);
  const [pilih, setPilih] = useState<string | null>(null);
  const [alasan, setAlasan] = useState<string | null>(null);
  const lolosAi = T.lolosAi;

  const terbuka = antrean.find((k) => k.id === pilih) ?? antrean[0];
  const sisa = antrean.filter((k) => k !== terbuka);

  const keluarkan = (id: string) => {
    setAntrean((d) => d.filter((k) => k.id !== id));
    setPilih(null);
    setAlasan(null);
  };
  const setujui = (k: KirimanWahana) => {
    keluarkan(k.id);
    toast(`${cariWahana(k.wahana)?.nama} ${namaKelompok(k.kelompok)} disetujui. Poin masuk ke skor tim.`);
  };
  const tolak = (k: KirimanWahana) => {
    if (!alasan) {
      toast("Pilih alasan bila ditolak dulu.", "galat");
      return;
    }
    keluarkan(k.id);
    toast(`Foto ${cariWahana(k.wahana)?.nama} ditolak: ${alasan}. Slot tetap dipegang.`, "info");
  };

  return (
    <div className={s.layar}>
      <TopBar judul="Tinjauan Wahana" kembaliKe={app(RP.gameMisi)} aksi={<IkonTombol ikon="sliders-horizontal" label="Status wahana dan slot" href={app(`${RP.tinjauWahana}/status`)} />} />
      <div className={s.isi}>
        <div className={s.ubin}>
          <div className={s.ubinItem}><span className={teks.numeralM}>{antrean.length}</span><span className={teks.bodyS}>menunggu</span></div>
          <div className={s.ubinItem}><span className={teks.numeralM}>{lolosAi}</span><span className={teks.bodyS}>lolos AI</span></div>
          <div className={s.ubinItem}><span className={teks.numeralM}>{T.wahanaAktif}</span><span className={teks.bodyS}>wahana aktif</span></div>
        </div>

        {terbuka ? (
          <>
            <p className={`${teks.kicker} ${s.eyebrow}`}>URUT JAM FOTO, TERLAMA DI ATAS</p>
            <Kartu k={terbuka} alasan={alasan} onAlasan={setAlasan} onTolak={() => tolak(terbuka)} onSetujui={() => setujui(terbuka)} />
            {sisa.length ? (
              <div className={s.daftar}>
                {sisa.map((k) => {
                  const info = `${cariWahana(k.wahana)?.nama} · ${k.jam} · AI ${k.ai}%`;
                  return (
                    <button key={k.id} type="button" className={s.barisAntre} onClick={() => { setPilih(k.id); setAlasan(null); }} aria-label={`Buka foto ${namaKelompok(k.kelompok)}, ${info}`}>
                      <LencanaKelompok kelompok={cariKelompok(k.kelompok)} />
                      <span className={s.kepalaTeks}>
                        <span className={teks.title}>{namaKelompok(k.kelompok)}</span>
                        <span className={`${teks.bodyS} ${s.redup}`}>{info}</span>
                      </span>
                      <Ikon nama="caret-right" className={s.panah} />
                    </button>
                  );
                })}
              </div>
            ) : null}
          </>
        ) : (
          <KeadaanKosong ikon="check-circle" judul="Antrean kosong" isi="Semua foto ragu sudah diputuskan. Foto baru masuk ke sini menurut jam foto." />
        )}
        <p className={`${teks.bodyS} ${s.catatan}`}>{T.catatan}</p>
      </div>
    </div>
  );
}

function Kartu({ k, alasan, onAlasan, onTolak, onSetujui }: { k: KirimanWahana; alasan: string | null; onAlasan: (a: string | null) => void; onTolak: () => void; onSetujui: () => void }) {
  const w = cariWahana(k.wahana);
  const pemegang = cariOrang(k.pemegangId);
  return (
    <article className={s.kartu} aria-label={`${namaKelompok(k.kelompok)}, ${w?.nama}`}>
      <div className={s.kepala}>
        <LencanaKelompok kelompok={cariKelompok(k.kelompok)} />
        <div className={s.kepalaTeks}>
          <span className={teks.title}>{namaKelompok(k.kelompok)}</span>
          <span className={`${teks.bodyS} ${s.redup}`}>{w?.nama} · {w?.tingkat} · {w?.poin} pt</span>
        </div>
      </div>
      <div className={s.fotoProfil}>
        <img src={FOTO_WAHANA} alt={`Foto bukti ${w?.nama}`} width={200} height={200} />
        <div className={s.profil}>
          <span className={s.inisialBesar} aria-hidden>{pemegang.inisial}</span>
          <span className={teks.bodyS}>Foto profil {pemegang.panggilan}</span>
        </div>
      </div>
      <p className={teks.bodyS}>Pemegang slot: {pemegang.panggilan} · dikirim {k.jam}</p>
      {k.catatanAi ? (
        <div className={s.catatanAi}>
          <span className={`${teks.kicker} ${s.redup}`}>CATATAN AI · {k.ai}%</span>
          <p className={teks.bodyS}>{k.catatanAi}</p>
        </div>
      ) : null}
      <div className={s.kelompokChip} role="group" aria-label="Alasan bila ditolak">
        <span className={teks.titleS}>Alasan bila ditolak</span>
        <div className={s.chipBaris}>
          {T.alasanTolak.map((a) => (
            <Chip key={a} terpilih={alasan === a} ikon={alasan === a ? "check" : undefined} onClick={() => onAlasan(alasan === a ? null : a)}>{a}</Chip>
          ))}
        </div>
      </div>
      <div className={s.aksiDua}>
        <button type="button" className={s.tolak} onClick={onTolak}>Tolak</button>
        <Tombol onClick={onSetujui}>Setujui</Tombol>
      </div>
    </article>
  );
}
