"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cariKelompok, cariOrang } from "../../../data/orang";
import {
  WAHANA_ATURAN,
  WAHANA_INFO,
  WAHANA_SESUDAH_FLYING_TORNADO,
  WAHANA_TEKS_SHEET,
  type TingkatWahana,
} from "../../../data/game-wahana";
import { teks } from "../../../theme/Tema";
import { Ikon, IkonTombol, Tombol } from "../../../ui";
import { app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import {
  KARTU_WAHANA,
  KELOMPOK_DEMO,
  PESERTA_DEMO,
  TINGKAT,
  bisaAmbil,
  cariWahana,
  hasilBerikut,
  hitungSkor,
  kuotaSaya,
  ambilSlot,
  lepasSlot,
  pastikanSesudahFlyingTornado,
  pemilikFoto,
  sisaKirimUlang,
  slotSaya,
  statusWahana,
  terapkanHasil,
  type JenisHasil,
  type KeadaanWahana,
} from "./logika";
import { RUTE_WAHANA } from "./rute-wahana";
import { LabelTingkat, SheetWahana } from "./SheetWahana";
import { RINGKAS_SKOR_AWAL, RINGKAS_SKOR_SESUDAH, TEKS } from "./teks-lokal";
import { bacaWahana, ubahWahana, useWahana } from "./toko";
import s from "./daftar-wahana.module.css";

/*
 * P03 Daftar wahana dan skor tim (77747), satu halaman panjang. Semua sheet (P03j, P03k, P04a sampai P04c,
 * P06, P07a sampai P07d) dibuka di halaman ini. Kamera bukti (P05a, P05b) berada di layar sendiri.
 */

export const FOTO_BUKTI = "/dev/wam2026-ui/kv-shaping-tomorrow.jpg";
/** Lama demo "Memeriksa foto" (desain: biasanya 3 sampai 8 detik). */
export const LAMA_PERIKSA = 2400;

type TahapBukti = "pratinjau" | "memeriksa" | JenisHasil;
export type SheetDaftar =
  | { jenis: "wahana"; id: string }
  | { jenis: "jelajah" }
  | { jenis: "kompak" }
  | { jenis: "bukti"; id: string; tahap: TahapBukti };

type Saring = "semua" | TingkatWahana;
const nama = (id: string) => cariOrang(id).panggilan;
const labelTingkat = (id: string) => {
  const w = cariWahana(id);
  return { tingkat: w.tingkat, label: `${w.tingkat} · ${w.poin} pt` };
};

/* ---------- Kepala dan kartu skor ---------- */

function Kepala() {
  const kelompok = cariKelompok(KELOMPOK_DEMO);
  return (
    <header className={s.kepala}>
      <IkonTombol ikon="caret-left" label="Kembali" href={app(RUTE_WAHANA.pembuka)} />
      <div className={s.kepalaTeks}>
        <p className={`${teks.kicker} ${s.redup}`}>{WAHANA_INFO.nama.toUpperCase()}</p>
        <h1 className={teks.title}>Kelompok {kelompok.nama}</h1>
      </div>
      <span className={s.chipTutup}>
        <Ikon nama="clock" />
        <span className={teks.label}>{KARTU_WAHANA.sisa}</span>
      </span>
    </header>
  );
}

function KartuSkor({ k, onBuka }: { k: KeadaanWahana; onBuka: (s: SheetDaftar) => void }) {
  const skor = hitungSkor(k);
  const kompakSisa = skor.belumDua.length;
  return (
    <section className={s.kartuSkor} aria-label="Skor tim">
      <div className={s.angka}>
        <div className={s.skor}>
          <p className={`${teks.kicker} ${s.redup}`}>{TEKS.skorTim}</p>
          <p className={s.nilai}>
            <span className={teks.numeralL}>{skor.skorTim}</span>
            <span className={`${teks.bodyS} ${s.redup}`}>pt</span>
          </p>
        </div>
        <div className={s.sah}>
          <p className={`${teks.kicker} ${s.redup}`}>{TEKS.wahanaSah}</p>
          <p className={teks.numeralM}>{skor.wahanaSah}</p>
        </div>
      </div>
      <p className={`${teks.bodyS} ${s.redup}`}>
        {k.berubah ? RINGKAS_SKOR_SESUDAH(skor.rataRata, skor.anggota.length) : RINGKAS_SKOR_AWAL(skor.rataRata, WAHANA_ATURAN.bonusJelajah)}
      </p>
      <ul className={s.anggota} aria-label="Wahana sah per anggota">
        {skor.anggota.map((a) => (
          <li key={a.idOrang} className={s.chipAnggota} data-nada={a.wahana >= 2 ? "sukses" : "peringatan"}>
            <span className={teks.label}>{nama(a.idOrang)}</span>
            <span className={teks.titleS}>{a.wahana}</span>
          </li>
        ))}
      </ul>
      <button type="button" className={s.barisBonus} onClick={() => onBuka({ jenis: "kompak" })} aria-haspopup="dialog">
        <span className={s.chipBonus} data-nada={skor.bonusKompakTercapai ? "sukses" : "netral"}>
          {skor.bonusKompakTercapai ? <Ikon nama="check" ukuran={16} /> : null}
          <span className={teks.titleS}>{TEKS.bonusKompak}</span>
          <Ikon nama="info" ukuran={16} className={s.ikonInfo} />
        </span>
        <span className={`${teks.bodyS} ${s.redup} ${s.keterangan}`}>
          {skor.bonusKompakTercapai ? `+${WAHANA_ATURAN.bonusKompak}` : TEKS.kompakSisa(kompakSisa)}
        </span>
      </button>
      <button type="button" className={s.barisBonus} onClick={() => onBuka({ jenis: "jelajah" })} aria-haspopup="dialog">
        <span className={s.chipBonus} data-nada={skor.bonusJelajahTercapai ? "sukses" : "netral"}>
          {skor.bonusJelajahTercapai ? <Ikon nama="check" ukuran={16} /> : null}
          <span className={teks.titleS}>{TEKS.bonusJelajah}</span>
          <Ikon nama="info" ukuran={16} className={s.ikonInfo} />
        </span>
        <span className={`${teks.bodyS} ${s.redup} ${s.keterangan}`}>+{WAHANA_ATURAN.bonusJelajah}</span>
      </button>
    </section>
  );
}

/* ---------- Kartu wahana ---------- */

function KartuWahana({ k, id, onBuka }: { k: KeadaanWahana; id: string; onBuka: (s: SheetDaftar) => void }) {
  const w = cariWahana(id);
  const slot = k.slot[id];
  const st = statusWahana(k, id);
  const petunjuk = st.sayaPegang ? TEKS.ketukFoto : st.pemegangLain ? TEKS.ketukTeman : null;
  return (
    <li>
      <button type="button" className={s.kartuWahana} data-slotmu={st.sayaPegang || undefined} onClick={() => onBuka({ jenis: "wahana", id })} aria-haspopup="dialog">
        <span className={s.wahanaInfo}>
          <LabelTingkat tingkat={w.tingkat} />
          <span className={teks.title}>{w.nama}</span>
          {st.sayaSah ? null : (
            <span className={s.slot}>
              {slot.sah.map((o) => (
                <span key={o} className={s.slotSah}>
                  <Ikon nama="check" ukuran={16} />
                  <span className={teks.label}>{nama(o)}</span>
                </span>
              ))}
              {st.sayaPegang ? <span className={`${s.slotmu} ${teks.label}`}>{TEKS.slotmu}</span> : null}
              {st.pemegangLain ? <span className={`${s.slotTeman} ${teks.label}`}>{nama(st.pemegangLain)}</span> : null}
              {Array.from({ length: st.sisa }, (_, i) => <span key={i} className={s.slotKosong} aria-hidden />)}
              <span className={s.tersembunyi}>{TEKS.sisaSlot(st.sisa, WAHANA_ATURAN.slotPerWahana)}</span>
            </span>
          )}
          {petunjuk ? <span className={`${teks.bodyS} ${st.sayaPegang ? s.petunjukSaya : s.petunjukTeman}`}>{petunjuk}</span> : null}
        </span>
        <span className={s.wahanaSisi}>
          <span className={teks.title}>{w.poin} pt</span>
          {st.sayaSah ? (
            <span className={s.chipSelesai}>
              <Ikon nama="check-circle" />
              <span className={teks.label}>{TEKS.kamuSelesai}</span>
            </span>
          ) : null}
        </span>
      </button>
    </li>
  );
}

/* ---------- Isi sheet ---------- */

function Panduan() {
  return (
    <div className={s.panduan}>
      <div className={s.dihitung}>
        <p className={`${teks.titleS} ${s.panduanJudul}`}><Ikon nama="check" ukuran={16} />{TEKS.dihitung}</p>
        <p className={teks.bodyS}>{WAHANA_ATURAN.dihitung}</p>
      </div>
      <div className={s.ditolak}>
        <p className={`${teks.titleS} ${s.panduanJudul}`}><Ikon nama="x" ukuran={16} />{TEKS.ditolak}</p>
        <p className={teks.bodyS}>{WAHANA_ATURAN.ditolak}</p>
      </div>
    </div>
  );
}

function FotoBukti() {
  return (
    <div className={s.foto}>
      <img src={FOTO_BUKTI} alt="Foto bukti yang baru diambil" width={358} height={220} />
    </div>
  );
}

function IsiWahana({ k, id, onTutup }: { k: KeadaanWahana; id: string; onTutup: () => void }) {
  const router = useRouter();
  const w = cariWahana(id);
  const st = statusWahana(k, id);
  const pegang = slotSaya(k);
  if (st.sayaPegang) {
    return (
      <>
        {w.deskripsi ? <p className={teks.bodyM}>{w.deskripsi}</p> : null}
        <p className={teks.bodyM}>{WAHANA_TEKS_SHEET.slotmu.teks}</p>
        <Panduan />
        <div className={s.aksi}>
          <Tombol penuh onClick={() => router.push(app(RUTE_WAHANA.kamera(id)))}>{WAHANA_TEKS_SHEET.slotmu.tombol}</Tombol>
          <Tombol penuh varian="secondary" onClick={() => { ubahWahana((x) => lepasSlot(x, id)); onTutup(); }}>{WAHANA_TEKS_SHEET.slotmu.lepas}</Tombol>
        </div>
      </>
    );
  }
  const teman = st.pemegangLain;
  return (
    <>
      {w.deskripsi ? <p className={teks.bodyM}>{w.deskripsi}</p> : null}
      <p className={teks.bodyS}>{TEKS.sisaSlot(st.sisa, WAHANA_ATURAN.slotPerWahana)}</p>
      <Panduan />
      <p className={`${teks.bodyS} ${s.redup}`}>{TEKS.kuota(kuotaSaya(k), WAHANA_ATURAN.maksPerOrang)}</p>
      {pegang && !st.sayaSah ? (
        <p className={`${teks.bodyS} ${s.kotakKrem}`}>{TEKS.masihPegang(cariWahana(pegang).nama)}</p>
      ) : bisaAmbil(k, id) ? (
        <Tombol penuh onClick={() => { ubahWahana((x) => ambilSlot(x, id)); onTutup(); }}>{WAHANA_TEKS_SHEET.ambilSlot.tombol}</Tombol>
      ) : null}
      {teman ? (
        <section className={s.teman} aria-labelledby="judul-fotokan-teman">
          <h3 id="judul-fotokan-teman" className={teks.heading3}>{WAHANA_TEKS_SHEET.fotokanTeman.judul}</h3>
          <p className={`${teks.bodyS} ${s.redup}`}>{WAHANA_TEKS_SHEET.fotokanTeman.teks}</p>
          <button type="button" className={s.barisTeman} onClick={() => router.push(app(RUTE_WAHANA.kamera(id, teman)))}>
            <span className={`${teks.title} ${s.isiPenuh}`}>{nama(teman)}</span>
            <span className={`${teks.bodyS} ${s.redup}`}>{k.ditinjau.includes(id) ? TEKS.menungguPanitia : WAHANA_TEKS_SHEET.fotokanTeman.statusTeman}</span>
            <Ikon nama="caret-right" />
          </button>
        </section>
      ) : null}
    </>
  );
}

function IsiBukti({ k, id, tahap, onTahap, onTutup }: { k: KeadaanWahana; id: string; tahap: TahapBukti; onTahap: (t: TahapBukti) => void; onTutup: () => void }) {
  const router = useRouter();
  const w = cariWahana(id);
  const pemilik = pemilikFoto(k, id);
  const kamera = () => router.push(app(RUTE_WAHANA.kamera(id, pemilik !== PESERTA_DEMO ? pemilik : undefined)));
  const [isi, setIsi] = useState(false);
  // Masuk tahap Memeriksa: bilah mulai kosong (disesuaikan saat render), lalu terisi sesudah 30 ms.
  const [tahapLalu, setTahapLalu] = useState(tahap);
  if (tahap !== tahapLalu) {
    setTahapLalu(tahap);
    if (tahap === "memeriksa") setIsi(false);
  }
  useEffect(() => {
    if (tahap !== "memeriksa") return;
    const t = window.setTimeout(() => setIsi(true), 30);
    return () => window.clearTimeout(t);
  }, [tahap]);

  if (tahap === "pratinjau") {
    return (
      <>
        <FotoBukti />
        <div className={s.aksi}>
          <Tombol penuh varian="secondary" onClick={kamera}>{TEKS.ambilUlang}</Tombol>
          <Tombol penuh onClick={() => onTahap("memeriksa")}>{TEKS.kirimBukti}</Tombol>
        </div>
      </>
    );
  }
  if (tahap === "memeriksa") {
    return (
      <>
        <FotoBukti />
        <div className={s.bilah} role="progressbar" aria-label={TEKS.memeriksa} aria-valuetext={TEKS.memeriksa}>
          <span className={s.bilahIsi} data-isi={isi || undefined} style={{ transitionDuration: `${LAMA_PERIKSA}ms` }} />
        </div>
        <div className={s.blok}>
          <p className={teks.title} role="status">{TEKS.memeriksa}</p>
          <p className={`${teks.bodyS} ${s.redup}`}>{WAHANA_TEKS_SHEET.memeriksa}</p>
        </div>
        <Tombol penuh varian="secondary" onClick={onTutup}>{TEKS.lanjutLihat}</Tombol>
      </>
    );
  }
  if (tahap === "sah") {
    const h = k.hasilTerakhir?.wahana === id && k.hasilTerakhir.jenis === "sah"
      ? k.hasilTerakhir
      : { idOrang: WAHANA_SESUDAH_FLYING_TORNADO.idOrang, poin: w.poin, skorSebelum: WAHANA_SESUDAH_FLYING_TORNADO.skorSebelum, skorSesudah: WAHANA_SESUDAH_FLYING_TORNADO.skorSesudah };
    return (
      <>
        <FotoBukti />
        <div className={s.status}>
          <span className={`${s.chipStatus} ${s.chipSah}`}><Ikon nama="check-circle" /><span className={teks.label}>{TEKS.sah}</span></span>
          <span className={`${teks.bodyS} ${s.redup} ${s.waktu}`}>{TEKS.disetujui(WAHANA_SESUDAH_FLYING_TORNADO.jam)}</span>
        </div>
        <div className={s.kotakPoin}>
          <div className={s.poinKepala}>
            <p className={`${teks.kicker} ${s.redup} ${s.isiPenuh}`}>{TEKS.poinDidapat}</p>
            <p className={teks.numeralM}>+{h.poin}</p>
          </div>
          <div className={s.garis} aria-hidden />
          <p className={`${teks.bodyM} ${s.barisNilai}`}><span>{nama(h.idOrang)} · {w.nama}</span><span>+{h.poin}</span></p>
          <div className={s.garis} aria-hidden />
          <p className={`${teks.title} ${s.barisNilai}`}><span>Skor tim</span><span>{h.skorSebelum} → {h.skorSesudah}</span></p>
        </div>
        <p className={`${teks.bodyS} ${s.redup}`}>{WAHANA_SESUDAH_FLYING_TORNADO.penjelasan}</p>
        <Tombol penuh onClick={onTutup}>{TEKS.kembaliKeWahana}</Tombol>
      </>
    );
  }
  if (tahap === "ditolak") {
    return (
      <>
        <FotoBukti />
        <div className={s.kotakTolak} role="alert">
          <p className={`${teks.titleS} ${s.judulTolak}`}>{TEKS.ditolak}</p>
          <p className={teks.bodyS}>{WAHANA_TEKS_SHEET.ditolak.alasan}</p>
        </div>
        <p className={`${teks.bodyS} ${s.redup}`}>{TEKS.kirimUlang(sisaKirimUlang(k, id), WAHANA_ATURAN.kirimUlang)}</p>
        <Tombol penuh onClick={kamera}>{TEKS.fotoUlang}</Tombol>
      </>
    );
  }
  return (
    <>
      <FotoBukti />
      <div className={s.status}>
        <span className={`${s.chipStatus} ${s.chipTunggu}`}><Ikon nama="hourglass-medium" /><span className={teks.label}>{TEKS.menungguPanitia}</span></span>
        <span className={`${teks.bodyS} ${s.redup} ${s.waktu}`}>{WAHANA_TEKS_SHEET.ditinjau.jam}</span>
      </div>
      <p className={teks.bodyM}>{WAHANA_TEKS_SHEET.ditinjau.teks}</p>
      <Tombol penuh varian="secondary" onClick={onTutup}>{TEKS.kembaliKeWahana}</Tombol>
    </>
  );
}

/* ---------- Layar ---------- */

type PropsDaftar = {
  sheetAwal?: SheetDaftar | null;
  /** Dipanggil sekali saat layar dibuka, untuk keadaan yang diminta frame (mis. P04a sesudah foto sah). */
  siapkan?: (k: KeadaanWahana) => KeadaanWahana;
};

export function DaftarWahana({ sheetAwal = null, siapkan }: PropsDaftar) {
  const k = useWahana();
  const [sheet, setSheet] = useState<SheetDaftar | null>(sheetAwal);
  const [saring, setSaring] = useState<Saring>("semua");
  const siapkanRef = useRef(siapkan);

  useEffect(() => {
    if (siapkanRef.current) ubahWahana(siapkanRef.current);
  }, []);

  // Kirim bukti: tahap memeriksa, lalu hasil deterministik (logika.hasilBerikut) diterapkan ke keadaan tim.
  const periksaId = sheet?.jenis === "bukti" && sheet.tahap === "memeriksa" ? sheet.id : null;
  // Disimpan terpisah dari sheet: "Lanjut lihat wahana" menutup sheet, pemeriksaan tetap jalan.
  const [periksa, setPeriksa] = useState<string | null>(null);
  if (periksaId && periksa !== periksaId) setPeriksa(periksaId);
  useEffect(() => {
    if (!periksa) return;
    const t = window.setTimeout(() => {
      const jenis = hasilBerikut(bacaWahana(), periksa);
      ubahWahana((x) => terapkanHasil(x, periksa, jenis));
      setSheet({ jenis: "bukti", id: periksa, tahap: jenis });
      setPeriksa(null);
    }, LAMA_PERIKSA);
    return () => window.clearTimeout(t);
  }, [periksa]);

  const tutup = () => setSheet(null);
  const daftar = k.urutan.filter((id) => saring === "semua" || cariWahana(id).tingkat === saring);
  const skor = hitungSkor(k);

  let judulSheet = "";
  let tingkatSheet: { tingkat: TingkatWahana; label: string } | undefined;
  if (sheet?.jenis === "wahana" || sheet?.jenis === "bukti") {
    judulSheet = cariWahana(sheet.id).nama;
    tingkatSheet = labelTingkat(sheet.id);
  } else if (sheet?.jenis === "jelajah") judulSheet = TEKS.bonusJelajah;
  else if (sheet?.jenis === "kompak") judulSheet = TEKS.bonusKompak;

  return (
    <>
      <Kepala />
      <div className={s.isi}>
        <KartuSkor k={k} onBuka={setSheet} />
        <div className={s.saring} role="group" aria-label="Saring tingkat">
          {(["semua", ...TINGKAT.map((t) => t.tingkat)] as Saring[]).map((t) => {
            const poin = TINGKAT.find((x) => x.tingkat === t)?.poin;
            return (
              <button key={t} type="button" className={`${teks.titleS} ${s.saringItem}`} aria-pressed={saring === t} onClick={() => setSaring(t)}>
                {t === "semua" ? TEKS.semua : `${t} ${poin}`}
              </button>
            );
          })}
        </div>
        <ul className={s.daftar} aria-label="Daftar wahana">
          {daftar.map((id) => <KartuWahana key={id} k={k} id={id} onBuka={setSheet} />)}
        </ul>
      </div>

      <SheetWahana terbuka={sheet !== null} onTutup={tutup} judul={judulSheet} tingkat={tingkatSheet}>
        {sheet?.jenis === "wahana" ? <IsiWahana k={k} id={sheet.id} onTutup={tutup} /> : null}
        {sheet?.jenis === "bukti" ? (
          <IsiBukti k={k} id={sheet.id} tahap={sheet.tahap} onTahap={(t) => setSheet({ jenis: "bukti", id: sheet.id, tahap: t })} onTutup={tutup} />
        ) : null}
        {sheet?.jenis === "jelajah" ? (
          <>
            <p className={teks.bodyM}>{TEKS.jelajahAturan}</p>
            {skor.bonusJelajahTercapai ? <p className={`${teks.bodyS} ${s.kotakHijau}`}>{TEKS.jelajahTercapai}</p> : null}
          </>
        ) : null}
        {sheet?.jenis === "kompak" ? (
          <>
            <p className={teks.bodyM}>{TEKS.kompakAturan}</p>
            <p className={`${teks.bodyS} ${s.redup}`}>{TEKS.kompakAjakan}</p>
            {skor.belumDua.length ? <p className={`${teks.bodyS} ${s.kotakKrem}`}>{TEKS.belumDua(skor.belumDua.map(nama))}</p> : null}
          </>
        ) : null}
      </SheetWahana>
    </>
  );
}

/* ---------- Pembungkus per frame (satu komponen per entri registri, supaya keadaan awal sheet ikut rute) ---------- */

const FT = "flying-tornado";

export function DaftarWahanaLayar(_: PropsLayar) {
  return <DaftarWahana />;
}
export function BonusJelajahLayar(_: PropsLayar) {
  return <DaftarWahana sheetAwal={{ jenis: "jelajah" }} />;
}
export function BonusKompakLayar(_: PropsLayar) {
  return <DaftarWahana sheetAwal={{ jenis: "kompak" }} />;
}
export function AmbilSlotLayar(_: PropsLayar) {
  return <DaftarWahana sheetAwal={{ jenis: "wahana", id: WAHANA_TEKS_SHEET.ambilSlot.wahana }} siapkan={pastikanSesudahFlyingTornado} />;
}
export function SlotmuLayar(_: PropsLayar) {
  return <DaftarWahana sheetAwal={{ jenis: "wahana", id: WAHANA_TEKS_SHEET.slotmu.wahana }} />;
}
export function FotokanTemanLayar(_: PropsLayar) {
  return <DaftarWahana sheetAwal={{ jenis: "wahana", id: WAHANA_TEKS_SHEET.fotokanTeman.wahana }} />;
}
export function PratinjauBuktiLayar({ param }: PropsLayar) {
  return <DaftarWahana sheetAwal={{ jenis: "bukti", id: idSah(param.wahana), tahap: "pratinjau" }} />;
}
export function MemeriksaBuktiLayar({ param }: PropsLayar) {
  return <DaftarWahana sheetAwal={{ jenis: "bukti", id: idSah(param.wahana), tahap: "memeriksa" }} />;
}
export function SahBuktiLayar({ param }: PropsLayar) {
  const id = idSah(param.wahana);
  return <DaftarWahana sheetAwal={{ jenis: "bukti", id, tahap: "sah" }} siapkan={(x) => (id === FT ? pastikanSesudahFlyingTornado(x) : x)} />;
}
export function DitolakBuktiLayar({ param }: PropsLayar) {
  const id = idSah(param.wahana);
  return (
    <DaftarWahana
      sheetAwal={{ jenis: "bukti", id, tahap: "ditolak" }}
      siapkan={(x) => (x.slot[id]?.memegang === PESERTA_DEMO && !(x.percobaan[id] ?? 0) ? terapkanHasil(x, id, "ditolak") : x)}
    />
  );
}
export function DitinjauBuktiLayar({ param }: PropsLayar) {
  const id = idSah(param.wahana);
  return (
    <DaftarWahana
      sheetAwal={{ jenis: "bukti", id, tahap: "ditinjau" }}
      siapkan={(x) => (pemilikFoto(x, id) !== PESERTA_DEMO && !x.ditinjau.includes(id) ? terapkanHasil(x, id, "ditinjau") : x)}
    />
  );
}

/** Param wahana dari rute; yang tidak dikenal kembali ke Flying Tornado (contoh desain). */
function idSah(id: string | undefined): string {
  return id && bacaWahana().urutan.includes(id) ? id : FT;
}
