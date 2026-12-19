"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  ALASAN_LAPOR, DRAF_BALASAN, JUDUL_SHEET_REAKSI, KOMENTAR_DISEMBUNYIKAN, KOMENTAR_TERTUNDA, PEMIRSA_KOMENTAR, REAKSI, REAKSI_ORANG,
  totalReaksi, type JenisReaksi, type Komentar, type PosMomen,
} from "../../data/momen";
import { cariKelompok, cariOrang } from "../../data/orang";
import { useDemo } from "../../shell/Demo";
import { teks } from "../../theme/Tema";
import { Banner, Ikon, Sheet, Tombol, useToast, type IconName } from "../../ui";
import { TEKS_MOMEN as T } from "./teks-momen";
import s from "./momen.module.css";

const gabung = (...k: (string | false | undefined | null)[]) => k.filter(Boolean).join(" ");
const IKON_REAKSI: Record<JenisReaksi, IconName> = Object.fromEntries(REAKSI.map((r) => [r.jenis, r.ikon])) as Record<JenisReaksi, IconName>;
export const ikonReaksi = (j: JenisReaksi) => IKON_REAKSI[j];

export function AvatarInisial({ id, ukuran = 40 }: { id: string; ukuran?: number }) {
  const o = cariOrang(id);
  return (
    <span className={s.avatar} style={{ width: ukuran, height: ukuran }} role="img" aria-label={o.panggilan}>
      <span aria-hidden>{o.inisial}</span>
    </span>
  );
}

/**
 * Sheet bawah versi Momen [107031]: pegangan, judul Heading 18 dan jumlah, tombol tutup 44 bergaris,
 * naik 220 ms easing-pegas (04 k5). Tutup lewat scrim, Escape, atau tombol tutup; fokus kembali ke pemicu.
 */
export function LembarMomen({ terbuka, onTutup, judul, jumlah, tinggi, besar, children }: {
  terbuka: boolean; onTutup: () => void; judul: string; jumlah?: number; tinggi?: boolean; besar?: boolean; children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const idJudul = useId();
  const tutupRef = useRef(onTutup);
  useEffect(() => { tutupRef.current = onTutup; }, [onTutup]);
  useEffect(() => {
    if (!terbuka) return;
    const pemicu = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const tekan = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Hanya sheet paling atas yang menutup; sheet lain di atasnya menangani Escape sendiri.
      const semua = document.querySelectorAll('[role="dialog"]');
      if (semua[semua.length - 1] !== ref.current) return;
      tutupRef.current();
    };
    document.addEventListener("keydown", tekan);
    return () => { document.removeEventListener("keydown", tekan); pemicu?.focus?.(); };
  }, [terbuka]);
  if (!terbuka) return null;
  return (
    <div className={s.scrim} onClick={onTutup}>
      <div ref={ref} className={gabung(s.sheet, tinggi && s.sheetTinggi)} role="dialog" aria-modal="true" aria-labelledby={idJudul} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className={s.pegangan} aria-hidden><span /></div>
        <div className={gabung(s.sheetKepala, besar && s.sheetKepalaBesar)}>
          <h2 id={idJudul}>{judul}</h2>
          {jumlah !== undefined ? <span className={s.sheetJumlah}>{jumlah}</span> : null}
          <button type="button" className={s.tutupBulat} aria-label="Tutup" onClick={onTutup}><Ikon nama="x" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------- Komentar ---------- */

export type KomentarLokal = Komentar & { tertunda?: boolean; balasan?: KomentarLokal[] };
export type AwalKomentar = "biasa" | "membalas" | "hapus" | "laporkan" | "offline";

function hapusDari(daftar: KomentarLokal[], id: string): KomentarLokal[] {
  return daftar.filter((k) => k.id !== id).map((k) => (k.balasan ? { ...k, balasan: hapusDari(k.balasan, id) } : k));
}
function cari(daftar: KomentarLokal[], id: string): KomentarLokal | undefined {
  for (const k of daftar) {
    if (k.id === id) return k;
    const b = k.balasan && cari(k.balasan, id);
    if (b) return b;
  }
  return undefined;
}
/** Jumlah semua komentar termasuk balasan. */
export function hitungKomentar(daftar: KomentarLokal[]): number {
  return daftar.reduce((n, k) => n + 1 + hitungKomentar(k.balasan ?? []), 0);
}

/** Daftar komentar awal untuk v16: Sari dan Raka, komentar Nanda tertunda. */
export function komentarOffline(pos: PosMomen): KomentarLokal[] {
  const atas = pos.komentar.filter((k) => k.penulis === "sari" || k.penulis === "raka").map((k) => ({ ...k, balasan: undefined }));
  return [...atas, { id: "k-tertunda", penulis: KOMENTAR_TERTUNDA.penulis, waktu: KOMENTAR_TERTUNDA.waktu, teks: KOMENTAR_TERTUNDA.teks, milikPemirsa: true, tertunda: true }];
}

function BarisKomentar({ k, balasan, onBalas, onLapor, onHapus, onKirimUlang }: {
  k: KomentarLokal; balasan?: boolean; onBalas: (k: KomentarLokal) => void; onLapor: (k: KomentarLokal) => void; onHapus: (k: KomentarLokal) => void; onKirimUlang: (k: KomentarLokal) => void;
}) {
  const o = cariOrang(k.penulis);
  return (
    <li className={gabung(s.komentar, balasan && s.komentarBalasan)}>
      <AvatarInisial id={k.penulis} ukuran={32} />
      <div className={s.komentarTeks}>
        <p className={s.barisNama}><span className={teks.titleS}>{o.panggilan}</span><span className={gabung(teks.bodyS, s.redup)}>{k.waktu}</span></p>
        <p className={teks.bodyM}>{k.teks}</p>
        <div className={s.aksiKomentar}>
          {k.tertunda ? (
            <>
              <span className={s.belumTerkirim}><Ikon nama="warning-circle" ukuran={16} />{KOMENTAR_TERTUNDA.status}</span>
              <button type="button" onClick={() => onKirimUlang(k)}>{T.kirimUlang}</button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => onBalas(k)} aria-label={`${T.balas} ${o.panggilan}`}>{T.balas}</button>
              {k.milikPemirsa ? (
                <button type="button" onClick={() => onHapus(k)} aria-label={`${T.hapus} komentarmu`}>{T.hapus}</button>
              ) : (
                <button type="button" onClick={() => onLapor(k)} aria-label={`${T.laporkan} komentar ${o.panggilan}`}>{T.laporkan}</button>
              )}
            </>
          )}
        </div>
      </div>
    </li>
  );
}

export function SheetKomentar({ pos, daftar, setDaftar, awal = "biasa", onTutup }: {
  pos: PosMomen; daftar: KomentarLokal[]; setDaftar: (d: KomentarLokal[]) => void; awal?: AwalKomentar; onTutup: () => void;
}) {
  const { jam } = useDemo();
  const toast = useToast();
  const offline = awal === "offline";
  const [balasKe, setBalasKe] = useState<KomentarLokal | null>(() => (awal === "membalas" ? cari(daftar, `k-${DRAF_BALASAN.ke}`) ?? null : null));
  const [isi, setIsi] = useState(awal === "membalas" ? DRAF_BALASAN.teks : "");
  const [hapus, setHapus] = useState<KomentarLokal | null>(() => (awal === "hapus" ? daftar.find((k) => k.milikPemirsa) ?? null : null));
  const [lapor, setLapor] = useState<KomentarLokal | null>(() => (awal === "laporkan" ? cari(daftar, "k-eko") ?? null : null));
  const [alasan, setAlasan] = useState<string>(ALASAN_LAPOR[0]);
  const medan = useRef<HTMLInputElement>(null);
  const nomor = useRef(0);
  const pemilik = cariOrang(pos.penulis).panggilan;

  const balas = (k: KomentarLokal) => { setBalasKe(k); medan.current?.focus(); };
  const kirim = () => {
    const t = isi.trim();
    if (!t) return;
    const baru: KomentarLokal = { id: `k-baru-${++nomor.current}`, penulis: PEMIRSA_KOMENTAR, waktu: jam, teks: t, milikPemirsa: true, tertunda: offline || undefined };
    if (balasKe) {
      const induk = daftar.find((k) => k.id === balasKe.id || k.balasan?.some((b) => b.id === balasKe.id));
      setDaftar(daftar.map((k) => (k === induk ? { ...k, balasan: [...(k.balasan ?? []), baru] } : k)));
    } else {
      setDaftar([...daftar, baru]);
    }
    setIsi("");
    setBalasKe(null);
  };
  const kirimUlang = (k: KomentarLokal) => setDaftar(daftar.map((x) => (x.id === k.id ? { ...x, tertunda: undefined } : x)));

  return (
    <>
      <LembarMomen terbuka onTutup={onTutup} judul={T.komentar} jumlah={pos.komentar.length ? hitungKomentar(daftar) + (pos.jumlahKomentar - hitungKomentar(pos.komentar)) : hitungKomentar(daftar)} tinggi>
        <div className={s.garis} />
        <div className={s.sheetIsi}>
          {offline ? <div className={s.bannerSheet}><Banner jenis="offline">{T.offlineKomentar}</Banner></div> : null}
          {daftar.length === 0 ? (
            <div className={s.kosongKomentar}>
              <span aria-hidden><Ikon nama="chat-circle" /></span>
              <p className={teks.title}>{T.belumAdaKomentar}</p>
              <p className={gabung(teks.bodyS, s.redup)}>{T.tulisPertamaUntuk(pemilik)}</p>
            </div>
          ) : (
            <ul aria-label={T.komentar} style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 4 }}>
              {daftar.map((k, i) => (
                <FragmenKomentar key={k.id} k={k} sisipSembunyi={offline && i === daftar.length - 1} onBalas={balas} onLapor={setLapor} onHapus={setHapus} onKirimUlang={kirimUlang} />
              ))}
            </ul>
          )}
        </div>
        {balasKe ? (
          <div className={s.membalas}>
            <p className={gabung(teks.bodyS, s.redup)}>{T.membalas(cariOrang(balasKe.penulis).panggilan)}</p>
            <button type="button" className={s.tutupBulat} aria-label="Batal membalas" onClick={() => setBalasKe(null)}><Ikon nama="x" /></button>
          </div>
        ) : null}
        <form className={s.penulis} onSubmit={(e) => { e.preventDefault(); kirim(); }}>
          <AvatarInisial id={PEMIRSA_KOMENTAR} ukuran={32} />
          <label className={teks.srOnly} htmlFor="tulis-komentar">{T.tulisKomentar}</label>
          <input ref={medan} id="tulis-komentar" className={s.medanKomentar} placeholder={T.tulisKomentar} value={isi} onChange={(e) => setIsi(e.target.value)} autoComplete="off" />
          <button type="submit" className={s.kirim} aria-label="Kirim komentar" disabled={!isi.trim()}><Ikon nama="paper-plane-tilt" /></button>
        </form>
      </LembarMomen>

      <Sheet
        terbuka={hapus !== null}
        onTutup={() => setHapus(null)}
        judul={T.hapusJudul}
        varian="konfirmasi"
        aksi={
          <>
            <Tombol varian="danger" penuh onClick={() => { if (hapus) setDaftar(hapusDari(daftar, hapus.id)); setHapus(null); }}>{T.hapusKomentar}</Tombol>
            <Tombol varian="quiet" penuh onClick={() => setHapus(null)}>{T.batal}</Tombol>
          </>
        }
      >
        <p className={gabung(teks.bodyM, s.redup)}>{T.hapusIsi}</p>
      </Sheet>

      <LembarMomen terbuka={lapor !== null} onTutup={() => setLapor(null)} judul={T.laporJudul} besar>
        {lapor ? (
          <div className={s.lapor}>
            <p className={gabung(teks.bodyS, s.redup)}>{T.laporIsi}</p>
            <div className={s.kutip}>
              <p className={teks.titleS}>{cariOrang(lapor.penulis).panggilan}</p>
              <p className={teks.bodyM}>{lapor.teks}</p>
            </div>
            <fieldset className={s.alasan}>
              <legend className={gabung(teks.label, s.redup)}>{T.alasan}</legend>
              {ALASAN_LAPOR.map((a) => (
                <button key={a} type="button" aria-pressed={alasan === a} onClick={() => setAlasan(a)}>{a}</button>
              ))}
            </fieldset>
            <div className={s.aksiLapor}>
              <Tombol penuh onClick={() => { setLapor(null); toast(T.toastLaporan, "sukses"); }}>{T.kirimLaporan}</Tombol>
              <Tombol varian="secondary" penuh onClick={() => setLapor(null)}>{T.batal}</Tombol>
            </div>
          </div>
        ) : null}
      </LembarMomen>
    </>
  );
}

function FragmenKomentar({ k, sisipSembunyi, ...aksi }: {
  k: KomentarLokal; sisipSembunyi: boolean; onBalas: (k: KomentarLokal) => void; onLapor: (k: KomentarLokal) => void; onHapus: (k: KomentarLokal) => void; onKirimUlang: (k: KomentarLokal) => void;
}) {
  return (
    <>
      {sisipSembunyi ? (
        <li className={s.disembunyikan}>
          <Ikon nama="eye-slash" ukuran={20} />
          <div>
            <p className={teks.titleS}>{KOMENTAR_DISEMBUNYIKAN.judul}</p>
            <p className={gabung(teks.bodyS, s.redup)}>{KOMENTAR_DISEMBUNYIKAN.alasan}</p>
          </div>
        </li>
      ) : null}
      <BarisKomentar k={k} {...aksi} />
      {(k.balasan ?? []).map((b) => <BarisKomentar key={b.id} k={b} balasan {...aksi} />)}
    </>
  );
}

/* ---------- Reaksi [107760] ---------- */

export function SheetReaksi({ pos, onTutup }: { pos: PosMomen; onTutup: () => void }) {
  const [filter, setFilter] = useState<JenisReaksi | "semua">("semua");
  const total = totalReaksi(pos.reaksi);
  const orang = REAKSI_ORANG.filter((r) => r.pos === pos.id && (filter === "semua" || r.jenis === filter));
  return (
    <LembarMomen terbuka onTutup={onTutup} judul={T.reaksi} jumlah={total}>
      <p className={gabung(teks.bodyS, s.redup, s.reaksiPengantar)}>{pos.id === "rani-kereta" ? JUDUL_SHEET_REAKSI : `${total} orang memberi reaksi untuk foto ${cariOrang(pos.penulis).panggilan}`}</p>
      <div className={s.filterReaksi} role="group" aria-label="Saring reaksi">
        <button type="button" aria-pressed={filter === "semua"} onClick={() => setFilter("semua")}>{T.semua(total)}</button>
        {REAKSI.map((r) => (
          <button key={r.jenis} type="button" aria-pressed={filter === r.jenis} onClick={() => setFilter(r.jenis)} aria-label={`${r.label} ${pos.reaksi[r.jenis]}`}>
            <Ikon nama={r.ikon as IconName} ukuran={16} />{pos.reaksi[r.jenis]}
          </button>
        ))}
      </div>
      <ul className={s.daftarReaksi} style={{ listStyle: "none", padding: 0 }} aria-label="Orang yang memberi reaksi">
        {orang.map((r) => {
          const o = cariOrang(r.orang);
          const info = REAKSI.find((x) => x.jenis === r.jenis)!;
          return (
            <li key={r.orang} className={s.barisReaksiOrang}>
              <AvatarInisial id={r.orang} />
              <div>
                <span className={teks.title}>{o.panggilan}</span>
                <span className={gabung(teks.bodyS, s.redup)}>{o.kelompok ? cariKelompok(o.kelompok).nama : ""}</span>
              </div>
              <Ikon nama={info.ikon as IconName} label={info.label} />
            </li>
          );
        })}
      </ul>
    </LembarMomen>
  );
}
