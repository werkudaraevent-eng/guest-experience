"use client";

import Link from "next/link";
import { useState } from "react";
import { BINGO_PENGATURAN_AI, BINGO_TINJAUAN_PANITIA } from "../../../data/game-bingo";
import { cariKelompok } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { BarisDaftar, Chip, Ikon, IkonTombol, Input, KeadaanKosong, LencanaKelompok, Sheet, TabSegmen, Tombol, TopBar, useToast } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { ANTREAN_BINGO, BANDING_BINGO, cariMisiBingo, fotoMisi, infoKiriman, infoRingkas, namaKelompok, type KirimanBingo } from "./data-lokal";
import s from "./kendali-b.module.css";

/*
 * 22 Night Bingo, panitia. 77301 A01 Antrean tinjauan (ragu dan banding), 77394 A01b Sheet tolak, 77458 A02 Audit lolos AI.
 * Satu layar dengan tiga segmen; sheet tolak dibuka dari tombol Tolak.
 */

type Segmen = "tinjau" | "banding" | "audit";
const T = BINGO_TINJAUAN_PANITIA;

function KartuKiriman({ k, onTolak, onSetujui }: { k: KirimanBingo; onTolak: () => void; onSetujui: () => void }) {
  const kel = cariKelompok(k.kelompok);
  return (
    <article className={s.kartu} aria-label={`${namaKelompok(k.kelompok)}, ${cariMisiBingo(k.misi)?.judul ?? k.misi}`}>
      <div className={s.kepala}>
        <LencanaKelompok kelompok={kel} />
        <div className={s.kepalaTeks}>
          <span className={teks.title}>{namaKelompok(k.kelompok)}</span>
          <span className={`${teks.bodyS} ${s.redup}`}>{infoKiriman(k)}</span>
        </div>
      </div>
      {k.label ? <div className={s.chipBaris}><Chip nada="peringatan" ikon="target">{k.label}</Chip></div> : null}
      <img className={s.foto} src={fotoMisi(k.misi)} alt={`Foto kiriman ${cariMisiBingo(k.misi)?.judul ?? k.misi}`} width={324} height={245} />
      {k.catatanAi ? (
        <div className={s.catatanAi}>
          <span className={`${teks.label} ${s.redup}`}>Catatan AI · {k.ai}%</span>
          <p className={teks.bodyS}>{k.catatanAi}</p>
        </div>
      ) : null}
      <div className={s.aksiDua}>
        <button type="button" className={s.tolak} onClick={onTolak}>Tolak</button>
        <Tombol onClick={onSetujui}>Setujui</Tombol>
      </div>
    </article>
  );
}

export function TinjauanBingo({ awal }: { awal?: "tolak" | "audit" } = {}) {
  const toast = useToast();
  const [segmen, setSegmen] = useState<Segmen>(awal === "audit" ? "audit" : "tinjau");
  const [antrean, setAntrean] = useState<KirimanBingo[]>(ANTREAN_BINGO);
  const [banding, setBanding] = useState<KirimanBingo[]>(BANDING_BINGO);
  const [pilih, setPilih] = useState<string | null>(null);
  const [tolakId, setTolakId] = useState<string | null>(awal === "tolak" ? ANTREAN_BINGO[0].id : null);
  const [alasan, setAlasan] = useState<string | null>(awal === "tolak" ? "Wajah sulit dikenali" : null);
  const [catatan, setCatatan] = useState(awal === "tolak" ? T.catatanTolak : "");
  const [aturan, setAturan] = useState(false);
  const lolosAi = T.lolosAi;

  const daftar = segmen === "banding" ? banding : antrean;
  const terbuka = daftar.find((k) => k.id === pilih) ?? daftar[0];
  const sisa = daftar.filter((k) => k !== terbuka);
  const menunggu = antrean.length + banding.length;
  const semua = [...antrean, ...banding];
  const target = semua.find((k) => k.id === tolakId);

  const keluarkan = (id: string) => {
    setAntrean((d) => d.filter((k) => k.id !== id));
    setBanding((d) => d.filter((k) => k.id !== id));
    setPilih(null);
  };
  const setujui = (k: KirimanBingo) => {
    keluarkan(k.id);
    toast(`${cariMisiBingo(k.misi)?.judul} ${namaKelompok(k.kelompok)} disetujui. Kotak jadi Sah.`);
  };
  const bukaTolak = (k: KirimanBingo) => {
    setTolakId(k.id);
    setAlasan(null);
    setCatatan("");
  };
  const tutupTolak = () => setTolakId(null);
  const konfirmasiTolak = () => {
    if (!target) return;
    keluarkan(target.id);
    setTolakId(null);
    toast(`Kiriman ${cariMisiBingo(target.misi)?.judul} ditolak. Tim bisa foto ulang.`, "info");
  };

  return (
    <div className={s.layar}>
      <TopBar judul="Tinjauan Bingo" kembaliKe={app(RP.gameMisi)} aksi={<IkonTombol ikon="sliders-horizontal" label="Aturan pemeriksa otomatis" onClick={() => setAturan(true)} />} />
      <div className={s.isi}>
        <div className={s.ubin}>
          <div className={s.ubinItem}><span className={teks.numeralS}>{menunggu}</span><span className={teks.bodyS}>menunggu</span></div>
          <div className={s.ubinItem}><span className={teks.numeralS}>{lolosAi}</span><span className={teks.bodyS}>lolos AI</span></div>
          <div className={s.ubinItem}><span className={teks.numeralS}>{T.timAktif}</span><span className={teks.bodyS}>kelompok aktif</span></div>
        </div>
        <TabSegmen<Segmen>
          label="Jenis tinjauan"
          nilai={segmen}
          onPilih={(n) => { setSegmen(n); setPilih(null); }}
          pilihan={[
            { nilai: "tinjau", label: `Perlu ditinjau ${antrean.length}` },
            { nilai: "banding", label: `Banding ${banding.length}` },
            { nilai: "audit", label: `Lolos AI ${lolosAi}` },
          ]}
        />

        {segmen === "audit" ? (
          <Audit />
        ) : terbuka ? (
          <>
            <p className={`${teks.kicker} ${s.eyebrow}`}>URUT JAM KIRIM, TERLAMA DI ATAS</p>
            <KartuKiriman k={terbuka} onTolak={() => bukaTolak(terbuka)} onSetujui={() => setujui(terbuka)} />
            {sisa.length ? (
              <div className={s.daftar}>
                {sisa.map((k) => (
                  <button key={k.id} type="button" className={s.barisAntre} onClick={() => setPilih(k.id)} aria-label={`Buka kiriman ${namaKelompok(k.kelompok)}, ${infoRingkas(k)}`}>
                    <LencanaKelompok kelompok={cariKelompok(k.kelompok)} />
                    <span className={s.kepalaTeks}>
                      <span className={teks.title}>{namaKelompok(k.kelompok)}</span>
                      <span className={`${teks.bodyS} ${s.redup}`}>{infoRingkas(k)}</span>
                    </span>
                    <Ikon nama="caret-right" className={s.panah} />
                  </button>
                ))}
              </div>
            ) : null}
            <p className={`${teks.bodyS} ${s.catatan}`}>Keputusan terkirim ke HP tim dalam 10 detik.</p>
          </>
        ) : (
          <KeadaanKosong
            ikon="check-circle"
            judul={segmen === "banding" ? "Tidak ada banding" : "Antrean kosong"}
            isi="Semua kiriman sudah diputuskan. Kiriman baru masuk ke sini menurut jam kirim."
          />
        )}
      </div>

      <Sheet
        terbuka={Boolean(target)}
        onTutup={tutupTolak}
        judul="Tolak kiriman"
        varian="formulir"
        aksi={
          <>
            <Tombol varian="danger" penuh disabled={!alasan} onClick={konfirmasiTolak}>Konfirmasi tolak</Tombol>
            <Tombol varian="quiet" penuh onClick={tutupTolak}>Batal</Tombol>
          </>
        }
      >
        {target ? (
          <div className={s.sheetIsi}>
            <p className={`${teks.bodyS} ${s.redup}`}>{cariMisiBingo(target.misi)?.judul} · {namaKelompok(target.kelompok)} · {target.jam}</p>
            <div className={s.kelompokChip} role="group" aria-label="Alasan">
              <span>Alasan</span>
              <div className={s.chipBaris}>
                {T.alasanTolak.map((a) => (
                  <Chip key={a} terpilih={alasan === a} ikon={alasan === a ? "check" : undefined} onClick={() => setAlasan(alasan === a ? null : a)}>{a}</Chip>
                ))}
              </div>
            </div>
            <Input label="Catatan untuk tim (opsional)" multibaris value={catatan} onChange={(e) => setCatatan(e.target.value)} />
            <p className={`${teks.bodyS} ${s.barisIkon}`}><Ikon nama="arrow-clockwise" ukuran={16} />Tim tetap bisa foto ulang, sisa 4 dari 5</p>
          </div>
        ) : null}
      </Sheet>

      <Sheet terbuka={aturan} onTutup={() => setAturan(false)} judul="Aturan pemeriksa otomatis" varian="formulir">
        <div className={s.daftar}>
          <BarisDaftar judul="Sah otomatis" info={`Keyakinan AI minimal ${BINGO_PENGATURAN_AI.sahOtomatisMinimal}`} />
          <BarisDaftar judul="Antrean panitia" info={BINGO_PENGATURAN_AI.antreanPanitia} />
          <BarisDaftar judul="Tolak otomatis" info={`Di bawah ${BINGO_PENGATURAN_AI.tolakOtomatisDiBawah}`} />
          <BarisDaftar judul="Kirim ulang per kotak" info={`${BINGO_PENGATURAN_AI.kirimUlangPerKotak} kali`} />
        </div>
      </Sheet>
    </div>
  );
}

function Audit() {
  return (
    <>
      <div className={s.infoAudit}>
        <Ikon nama="eye" />
        <p className={teks.bodyS}>Audit sekilas. Ketuk foto untuk melihat detail dan membatalkan bila ada kecurangan.</p>
      </div>
      <div className={s.kisi}>
        {T.audit.map((a) => {
          const m = cariMisiBingo(a.misi);
          return (
            <Link key={`${a.kelompok}-${a.misi}`} href={app(`${RP.tinjauBingo}/audit/${a.kelompok}/${a.misi}`)} className={s.ubinFoto} aria-label={`Detail ${m?.judul}, ${cariKelompok(a.kelompok).nama}, AI ${a.ai}%`}>
              <img src={fotoMisi(a.misi)} alt="" width={173} height={128} />
              <span className={teks.label}>{m?.judul}</span>
              <span className={`${teks.bodyS} ${s.redup}`}>{cariKelompok(a.kelompok).nama} · AI {a.ai}%</span>
            </Link>
          );
        })}
      </div>
      <section className={s.rekap}>
        <p className={`${teks.kicker} ${s.redup}`}>REKAP SEMENTARA, KHUSUS PANITIA</p>
        <h2 className={teks.title}>{T.rekap.kotakSah} kotak sah malam ini</h2>
        <p className={`${teks.bodyS} ${s.redup}`}>{T.rekap.lolosAi} lolos AI, {T.rekap.disetujuiPanitia} disetujui panitia. Skor dikunci sebelum Award Night.</p>
      </section>
    </>
  );
}

export const TinjauanBingoTolak = () => <TinjauanBingo awal="tolak" />;
export const TinjauanBingoAudit = () => <TinjauanBingo awal="audit" />;
export const TinjauanBingoUtama = () => <TinjauanBingo />;
