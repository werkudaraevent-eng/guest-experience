"use client";

import { useEffect, useId, useRef, useState, type PointerEvent as PointerEventReact } from "react";
import {
  REAKSI, REAKSI_DIPILIH, REAKSI_INSTAN_TEKS, UNGGAHAN_BARU, UNGGAHAN_BERJALAN, URUTAN_INSTAN, URUTAN_TIMELINE,
  PEMIRSA_KOMENTAR, cariPos, totalReaksi, type JenisReaksi, type PosMomen,
} from "../../data/momen";
import { cariKelompok, cariOrang } from "../../data/orang";
import { teks } from "../../theme/Tema";
import { Banner, Ikon, KeadaanGalat, KeadaanKosong, Skeleton, TabSegmen, Tombol, TombolTautan, useToast, type IconName } from "../../ui";
import { RUTE, app } from "../rute";
import type { PropsLayar } from "../tipe";
import { AvatarInisial, SheetKomentar, SheetReaksi, hitungKomentar, ikonReaksi, komentarOffline, type AwalKomentar, type KomentarLokal } from "./lembar";
import { FOTO_UNGGAH, RUTE_GALERI, TEKS_MOMEN as T } from "./teks-momen";
import { kurangiGerak, sesudah } from "./unggah/bagian";
import s from "./momen.module.css";

const gabung = (...k: (string | false | undefined | null)[]) => k.filter(Boolean).join(" ");

type Mode = "timeline" | "instan";
type Keadaan = "normal" | "memuat" | "kosong" | "offline" | "galat" | "unggahan-baru" | "mengunggah" | "pilih-reaksi";
type Lembar = { jenis: "komentar"; pos: string; awal: AwalKomentar } | { jenis: "reaksi"; pos: string } | null;
type Toast = "terkirim" | "gagal-simpan";

type Opsi = { mode: Mode; keadaan?: Keadaan; indeksInstan?: number; lembar?: Lembar; toast?: Toast };

/* ---------- Bagian bersama ---------- */

function KartuMengunggah() {
  const [batal, setBatal] = useState(false);
  const toast = useToast();
  if (batal) return null;
  const persen = Math.round((UNGGAHAN_BERJALAN.ke / UNGGAHAN_BERJALAN.jumlah) * 100) + 10;
  return (
    <div className={s.slotBanner}>
      <div className={s.kartuUnggah} role="status">
        <div className={s.kartuUnggahAtas}>
          <img src={FOTO_UNGGAH} alt="" width={48} height={48} />
          <div className={s.kartuUnggahTeks}>
            <span className={teks.title}>{T.mengunggah(UNGGAHAN_BERJALAN.jumlah)}</span>
            <span className={gabung(teks.bodyS, s.redup)}>{T.fotoKe(UNGGAHAN_BERJALAN.ke, UNGGAHAN_BERJALAN.jumlah)}</span>
          </div>
          <button type="button" className={s.tombolTeks} onClick={() => { setBatal(true); toast("Unggahan dibatalkan.", "info"); }}>{T.batal}</button>
        </div>
        <div className={s.jalur} role="progressbar" aria-label={T.mengunggah(UNGGAHAN_BERJALAN.jumlah)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={persen}>
          <span style={{ width: `${persen}%` }} />
        </div>
      </div>
    </div>
  );
}

function infoPenulis(pos: PosMomen): string {
  const bagian = [pos.kelompok ? cariKelompok(pos.kelompok).nama : null, pos.lokasi || null, pos.waktu];
  return bagian.filter(Boolean).join(" · ");
}

/** Pop reaksi (04 k6): kelas `pop` dipasang ulang tiap ketuk; tanpa skala bila gerak dikurangi. */
function usePop(): [number, () => void] {
  const [kunci, setKunci] = useState(0);
  return [kunci, () => { if (!kurangiGerak()) setKunci((k) => k + 1); }];
}

/* ---------- Timeline [106263] ---------- */

function KartuTimeline({ pos, pertama, pemilihAwal, onKomentar, onReaksi }: {
  pos: PosMomen; pertama?: boolean; pemilihAwal?: boolean; onKomentar: (fokus: boolean) => void; onReaksi: () => void;
}) {
  const penulis = cariOrang(pos.penulis);
  const [pilihan, setPilihan] = useState<JenisReaksi | null>(REAKSI_DIPILIH[pos.id] ?? null);
  const [pemilih, setPemilih] = useState(Boolean(pemilihAwal));
  const [slide, setSlide] = useState(0);
  const [pop, picuPop] = usePop();
  const tombolReaksi = useRef<HTMLButtonElement>(null);
  const kotakPemilih = useRef<HTMLDivElement>(null);
  const dibukaPengguna = useRef(false);
  const idPemilih = useId();
  const geser = useRef<HTMLDivElement>(null);

  const dasar = REAKSI_DIPILIH[pos.id] ? 1 : 0;
  const total = totalReaksi(pos.reaksi) - dasar + (pilihan ? 1 : 0);
  const teratas = [...REAKSI].sort((a, b) => pos.reaksi[b.jenis] - pos.reaksi[a.jenis]).slice(0, 3);
  const info = REAKSI.find((r) => r.jenis === pilihan);

  // Pemilih reaksi terbuka: ketuk di luar atau Escape menutup; fokus masuk ke pilihan bila dibuka pengguna.
  useEffect(() => {
    if (!pemilih) return;
    if (dibukaPengguna.current) {
      const tujuan = kotakPemilih.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]') ?? kotakPemilih.current?.querySelector<HTMLButtonElement>("button");
      tujuan?.focus({ preventScroll: true });
    }
    const luar = (e: PointerEvent) => {
      const t = e.target as Node;
      if (kotakPemilih.current?.contains(t) || tombolReaksi.current?.contains(t)) return;
      setPemilih(false);
    };
    const tekan = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setPemilih(false);
      tombolReaksi.current?.focus();
    };
    document.addEventListener("pointerdown", luar);
    document.addEventListener("keydown", tekan);
    return () => { document.removeEventListener("pointerdown", luar); document.removeEventListener("keydown", tekan); };
  }, [pemilih]);

  const bukaTutup = () => { dibukaPengguna.current = true; setPemilih((p) => !p); };
  const pilih = (j: JenisReaksi) => {
    setPilihan((p) => (p === j ? null : j));
    setPemilih(false);
    picuPop();
    tombolReaksi.current?.focus();
  };

  const saatGeser = () => {
    const el = geser.current;
    if (el) setSlide(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
  };

  return (
    <article className={gabung(s.unggahan, pertama && s.unggahanPertama)} aria-label={`Foto ${penulis.panggilan}, ${pos.waktu}`}>
      <header className={s.kepalaUnggahan}>
        <AvatarInisial id={pos.penulis} />
        <div className={s.kepalaTeks}>
          <span className={teks.title}>{penulis.panggilan}</span>
          <span className={gabung(teks.bodyS, s.redup)}>{infoPenulis(pos)}</span>
        </div>
      </header>

      <div className={s.foto}>
        <div ref={geser} className={s.geserFoto} onScroll={saatGeser} tabIndex={pos.foto.length > 1 ? 0 : undefined} aria-label={pos.foto.length > 1 ? `${pos.foto.length} foto, geser untuk melihat` : undefined}>
          {pos.foto.map((f, i) => (
            <img key={f} src={f} alt={i === 0 ? `Foto dari ${penulis.panggilan}${pos.keterangan ? `: ${pos.keterangan}` : ""}` : `Foto ${i + 1} dari ${penulis.panggilan}`} width={390} height={390} loading={pertama && i === 0 ? "eager" : "lazy"} />
          ))}
        </div>
        {pos.foto.length > 1 ? <span className={s.hitungFoto} aria-hidden>{slide + 1}/{pos.foto.length}</span> : null}
      </div>
      {pos.foto.length > 1 ? (
        <div className={s.titik} aria-hidden>
          {pos.foto.map((f, i) => <span key={f} data-aktif={i === slide} />)}
        </div>
      ) : null}

      <div className={s.aksi}>
        {pemilih ? (
          <div ref={kotakPemilih} id={idPemilih} className={s.pemilih} role="group" aria-label={T.pilihReaksi}>
            {REAKSI.map((r) => (
              <button key={r.jenis} type="button" aria-pressed={pilihan === r.jenis} onClick={() => pilih(r.jenis)}>
                <Ikon nama={(pilihan === r.jenis && r.jenis === "suka" ? "heart-fill" : r.ikon) as IconName} />
                {r.label}
              </button>
            ))}
          </div>
        ) : null}
        <button
          ref={tombolReaksi} type="button" className={s.tombolIkon} aria-pressed={pilihan !== null}
          aria-expanded={pemilih} aria-controls={pemilih ? idPemilih : undefined}
          aria-label={pilihan ? T.reaksimu(info?.label ?? "Suka") : T.beriReaksi}
          onClick={bukaTutup}
        >
          <span key={pop} className={pop ? s.pop : undefined} style={{ display: "inline-flex" }}>
            <Ikon nama={(pilihan === null ? "heart" : pilihan === "suka" ? "heart-fill" : ikonReaksi(pilihan)) as IconName} />
          </span>
        </button>
        <button type="button" className={s.tombolIkon} aria-label={T.komentar} onClick={() => onKomentar(true)}><Ikon nama="chat-circle" /></button>
      </div>

      {total > 0 ? (
        <button type="button" className={s.ringkasan} onClick={onReaksi} aria-label={`${total} reaksi. Lihat siapa saja`}>
          <span className={s.jenisReaksi} aria-hidden>
            {teratas.map((r) => <span key={r.jenis}><Ikon nama={r.ikon as IconName} ukuran={16} /></span>)}
          </span>
          <span className={teks.titleS}>{pos.ringkasReaksi ?? `${total} reaksi`}</span>
        </button>
      ) : null}

      {pos.keterangan ? <p className={gabung(teks.bodyM, s.keterangan)}>{pos.keterangan}</p> : null}

      {pos.jumlahKomentar > 0 ? (
        <>
          <button type="button" className={gabung(teks.bodyM, s.tautanBaris)} onClick={() => onKomentar(false)}>{T.lihatSemua(pos.jumlahKomentar)}</button>
          <div className={s.komentarAtas}>
            {pos.komentar.slice(0, 2).map((k) => (
              <p key={k.id}><b>{cariOrang(k.penulis).panggilan}</b><span className={teks.bodyM}>{k.teks}</span></p>
            ))}
          </div>
        </>
      ) : null}
      <button type="button" className={gabung(teks.bodyM, s.tulis)} onClick={() => onKomentar(true)}>
        <AvatarInisial id={PEMIRSA_KOMENTAR} ukuran={32} />
        {pos.jumlahKomentar > 0 ? T.tulisKomentar : T.tulisPertama}
      </button>
    </article>
  );
}

function SkeletonTimeline() {
  return (
    <div role="status" aria-label="Memuat momen">
      <div className={s.skelKepala}>
        <Skeleton lebar={40} tinggi={40} bulat />
        <div><Skeleton lebar="45%" batang /><Skeleton lebar="65%" batang /></div>
      </div>
      <div className={s.skelFoto}><Skeleton lebar="100%" tinggi={390} lembut /></div>
      <div className={s.skelTeks}>
        <Skeleton lebar="45%" batang /><Skeleton lebar="78%" batang /><Skeleton lebar="60%" batang />
      </div>
    </div>
  );
}

/* ---------- Instan [122588] ---------- */

function Instan({ indeksAwal, onKomentar, onReaksi, offline }: {
  indeksAwal: number; onKomentar: (pos: PosMomen, fokus: boolean) => void; onReaksi: (pos: PosMomen) => void; offline?: boolean;
}) {
  const urutan = offline ? (["laras-pagi"] as const) : URUTAN_INSTAN;
  const [indeks, setIndeks] = useState(indeksAwal % urutan.length);
  const [keluar, setKeluar] = useState<"kiri" | "kanan" | null>(null);
  const [seret, setSeret] = useState<{ x0: number; dx: number } | null>(null);
  const [pilihan, setPilihan] = useState<Record<string, JenisReaksi | null>>({ ...REAKSI_DIPILIH });
  const [pop, picuPop] = usePop();
  const pos = cariPos(urutan[indeks])!;
  const penulis = cariOrang(pos.penulis);
  const reaksiSaya = pilihan[pos.id] ?? null;

  const lanjut = (arah: "kiri" | "kanan") => {
    if (urutan.length < 2 || keluar) return;
    setKeluar(arah);
    sesudah(220, () => {
      setIndeks((i) => (arah === "kiri" ? i + 1 : i - 1 + urutan.length) % urutan.length);
      setKeluar(null);
    });
  };
  const turun = (e: PointerEventReact<HTMLDivElement>) => {
    if (urutan.length < 2) return;
    (e.currentTarget as HTMLDivElement).setPointerCapture?.(e.pointerId);
    setSeret({ x0: e.clientX, dx: 0 });
  };
  const gerak = (e: PointerEventReact<HTMLDivElement>) => { if (seret) setSeret({ ...seret, dx: e.clientX - seret.x0 }); };
  const naik = () => {
    if (!seret) return;
    const dx = seret.dx;
    setSeret(null);
    if (Math.abs(dx) > 80) lanjut(dx < 0 ? "kiri" : "kanan");
  };
  const reaksi = (j: JenisReaksi) => { setPilihan((p) => ({ ...p, [pos.id]: p[pos.id] === j ? null : j })); picuPop(); };

  const gayaDepan = seret && !kurangiGerak() ? { transform: `translateX(${seret.dx}px) rotate(${seret.dx / 30}deg)` } : undefined;
  // Jumlah reaksi ikut berubah saat pemirsa memberi atau membatalkan reaksi. Rani: desain Instan menulis 25, Timeline 24.
  const jumlah: Record<JenisReaksi, number> = { ...pos.reaksi };
  const awal = REAKSI_DIPILIH[pos.id];
  if (awal) jumlah[awal] -= 1;
  if (reaksiSaya) jumlah[reaksiSaya] += 1;
  const selisihDesain = pos.id === "rani-kereta" ? Number.parseInt(REAKSI_INSTAN_TEKS, 10) - totalReaksi(pos.reaksi) : 0;
  const total = totalReaksi(jumlah) + selisihDesain;
  const teratas = REAKSI.filter((r) => jumlah[r.jenis] > 0).sort((a, b) => jumlah[b.jenis] - jumlah[a.jenis]).slice(0, 3);

  return (
    <>
      <div
        className={s.tumpukan} tabIndex={0} role="group" aria-roledescription="tumpukan foto"
        aria-label={`Foto ${penulis.panggilan}, ${indeks + 1} dari ${urutan.length}. Geser atau tekan panah kiri dan kanan untuk foto lain`}
        onKeyDown={(e) => { if (e.key === "ArrowRight") lanjut("kiri"); if (e.key === "ArrowLeft") lanjut("kanan"); }}
        onPointerDown={turun} onPointerMove={gerak} onPointerUp={naik} onPointerCancel={() => setSeret(null)}
      >
        <div className={s.kartuBelakang} aria-hidden style={keluar ? { transform: "scale(1.02)" } : undefined} />
        <div className={s.kartuDepan} data-keluar={keluar ?? undefined} data-seret={seret ? "true" : undefined} style={gayaDepan}>
          <img src={pos.foto[0]} alt={`Foto dari ${penulis.panggilan}${pos.keterangan ? `: ${pos.keterangan}` : ""}`} width={330} height={300} />
          <span className={gabung(s.chipMedia, s.chipAtas)}>{penulis.panggilan} · {pos.waktu}</span>
          {pos.keterangan || total > 0 ? (
            <div className={s.lapisInstan}>
              {pos.keterangan ? <p className={s.keteranganFoto}>{pos.keterangan}</p> : null}
              {total > 0 ? (
                <button type="button" className={s.reaksiKecil} onClick={() => onReaksi(pos)} onPointerDown={(e) => e.stopPropagation()} aria-label={`${total} reaksi. Lihat siapa saja`}>
                  <span className={s.ikonReaksiKecil} aria-hidden>
                    {teratas.map((r) => <span key={r.jenis}><Ikon nama={r.ikon as IconName} ukuran={14} /></span>)}
                  </span>
                  <span>{`${total} reaksi`}</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
      <div className={s.instanTeks}>
        <button type="button" className={gabung(teks.bodyM, s.tautanBaris)} onClick={() => onKomentar(pos, pos.jumlahKomentar === 0)}>
          {pos.jumlahKomentar > 0 ? T.lihatSemua(pos.jumlahKomentar) : T.tulisPertama}
        </button>
      </div>
      <div className={s.barisReaksi} role="group" aria-label="Beri reaksi">
        {REAKSI.map((r) => {
          const aktif = reaksiSaya === r.jenis;
          return (
            <button key={r.jenis} type="button" className={s.reaksiBulat} aria-pressed={aktif} aria-label={r.label} onClick={() => reaksi(r.jenis)}>
              <span key={aktif ? pop : 0} className={aktif && pop ? s.pop : undefined} style={{ display: "inline-flex" }}>
                <Ikon nama={(aktif && r.jenis === "suka" ? "heart-fill" : r.ikon) as IconName} />
              </span>
            </button>
          );
        })}
        <button type="button" className={s.reaksiBulat} aria-label={T.komentar} onClick={() => onKomentar(pos, true)}><Ikon nama="chat-circle" /></button>
      </div>
    </>
  );
}

function SkeletonInstan() {
  return (
    <div role="status" aria-label="Memuat momen">
      <div className={s.skelTumpukan}>
        <div aria-hidden />
        <Skeleton lebar="100%" tinggi={300} lembut />
      </div>
      <div className={s.skelBaris}><Skeleton lebar="88%" batang /><Skeleton lebar="62%" batang /></div>
    </div>
  );
}

/* ---------- Layar ---------- */

function LayarMomen({ mode: modeAwal, keadaan: keadaanAwal = "normal", indeksInstan = 0, lembar: lembarAwal = null, toast: toastAwal }: Opsi) {
  const [mode, setMode] = useState<Mode>(modeAwal);
  const [keadaan, setKeadaan] = useState<Keadaan>(keadaanAwal);
  const [lembar, setLembar] = useState<Lembar>(lembarAwal);
  const [komentar, setKomentar] = useState<Record<string, KomentarLokal[]>>(() => {
    const awal: Record<string, KomentarLokal[]> = {};
    for (const id of URUTAN_TIMELINE) awal[id] = cariPos(id)!.komentar;
    if (lembarAwal?.jenis === "komentar" && lembarAwal.awal === "offline") awal[lembarAwal.pos] = komentarOffline(cariPos(lembarAwal.pos)!);
    return awal;
  });
  const toast = useToast();
  const sudahToast = useRef(false);
  useEffect(() => {
    if (!toastAwal || sudahToast.current) return;
    sudahToast.current = true;
    if (toastAwal === "terkirim") toast(T.toastTersimpan, "sukses");
    else toast(T.toastGagalSimpan, "galat");
  }, [toastAwal, toast]);

  const bukaKomentar = (pos: PosMomen) => setLembar({ jenis: "komentar", pos: pos.id, awal: keadaan === "offline" ? "offline" : "biasa" });
  const bukaReaksi = (pos: PosMomen) => setLembar({ jenis: "reaksi", pos: pos.id });
  const offline = keadaan === "offline";
  const isi = () => {
    if (keadaan === "memuat") return mode === "timeline" ? <SkeletonTimeline /> : <SkeletonInstan />;
    if (keadaan === "kosong") {
      return (
        <div className={s.slotKosong}>
          <KeadaanKosong ikon="camera" judul={T.kosongJudul} isi={T.kosongIsi} aksi={<TombolTautan href={app("momen/kamera")}>{T.ambilFoto}</TombolTautan>} />
        </div>
      );
    }
    if (keadaan === "galat") {
      return (
        <div className={s.kartuGalat}>
          <KeadaanGalat judul={T.galatJudul} isi={T.galatIsi} aksi={<Tombol onClick={() => setKeadaan("normal")}>{T.cobaLagi}</Tombol>} />
        </div>
      );
    }
    if (mode === "instan") {
      return (
        <>
          {offline ? <div className={s.slotBanner}><Banner jenis="offline">{T.offline}</Banner></div> : null}
          <div style={{ paddingTop: 12 }}>
            <Instan indeksAwal={indeksInstan} offline={offline} onKomentar={bukaKomentar} onReaksi={bukaReaksi} />
          </div>
        </>
      );
    }
    const daftar = offline ? ["laras-pagi"] : [...URUTAN_TIMELINE];
    return (
      <>
        {offline ? <div className={s.slotBanner}><Banner jenis="offline">{T.offline}</Banner></div> : null}
        {keadaan === "mengunggah" ? <KartuMengunggah /> : null}
        {keadaan === "unggahan-baru" ? (
          <div className={s.slotPill}>
            <button type="button" className={gabung(teks.titleS, s.pill)} onClick={() => setKeadaan("normal")}>
              <Ikon nama="arrow-up" ukuran={20} />{T.unggahanBaru(UNGGAHAN_BARU)}
            </button>
          </div>
        ) : null}
        {daftar.map((id, i) => {
          const pos = cariPos(id)!;
          const jumlah = hitungKomentar(komentar[id] ?? []) + (pos.jumlahKomentar - hitungKomentar(pos.komentar));
          return (
            <KartuTimeline
              key={id} pos={{ ...pos, jumlahKomentar: jumlah, komentar: komentar[id] ?? [] }} pertama={i === 0}
              pemilihAwal={keadaan === "pilih-reaksi" && i === 0}
              onKomentar={() => bukaKomentar(pos)} onReaksi={() => bukaReaksi(pos)}
            />
          );
        })}
      </>
    );
  };

  const posLembar = lembar ? cariPos(lembar.pos)! : null;
  return (
    <div className={s.layar}>
      <div style={{ paddingTop: 40 }}>
        <div className={s.kepala}>
          <h1 className={s.judul}>{T.judul}</h1>
          <div className={s.kepalaAksi}>
            <TombolTautan varian="quiet" ikon="images" href={app(RUTE_GALERI)} className={s.tombolGaleri}>{T.galeri}</TombolTautan>
            <TombolTautan varian="secondary" href={app("momen/kamera")} className={s.tombolFoto}>{T.foto}</TombolTautan>
          </div>
        </div>
        <div className={s.mode}>
          <TabSegmen<Mode>
            label="Tampilan Momen" nilai={mode} onPilih={setMode}
            pilihan={[{ nilai: "timeline", label: T.modeTimeline }, { nilai: "instan", label: T.modeInstan }]}
          />
        </div>
      </div>
      {isi()}

      {lembar?.jenis === "komentar" && posLembar ? (
        <SheetKomentar
          pos={posLembar} awal={lembar.awal}
          daftar={komentar[posLembar.id] ?? []}
          setDaftar={(d) => setKomentar((k) => ({ ...k, [posLembar.id]: d }))}
          onTutup={() => setLembar(null)}
        />
      ) : null}
      {lembar?.jenis === "reaksi" && posLembar ? <SheetReaksi pos={posLembar} onTutup={() => setLembar(null)} /> : null}
    </div>
  );
}

/* ---------- Layar terdaftar ---------- */

const buat = (o: Opsi) => {
  function Layar(_: PropsLayar) { return <LayarMomen {...o} />; }
  return Layar;
};

// Timeline
export const MomenTimeline = buat({ mode: "timeline" });
export const MomenPilihReaksi = buat({ mode: "timeline", keadaan: "pilih-reaksi" });
export const MomenUnggahanBaru = buat({ mode: "timeline", keadaan: "unggahan-baru" });
export const MomenMengunggah = buat({ mode: "timeline", keadaan: "mengunggah" });
export const MomenMemuat = buat({ mode: "timeline", keadaan: "memuat" });
export const MomenKosong = buat({ mode: "timeline", keadaan: "kosong" });
export const MomenOffline = buat({ mode: "timeline", keadaan: "offline" });
export const MomenGalat = buat({ mode: "timeline", keadaan: "galat" });
// Sheet komentar dan reaksi
export const MomenKomentar = buat({ mode: "timeline", lembar: { jenis: "komentar", pos: "rani-kereta", awal: "biasa" } });
export const MomenKomentarMembalas = buat({ mode: "timeline", lembar: { jenis: "komentar", pos: "rani-kereta", awal: "membalas" } });
export const MomenKomentarHapus = buat({ mode: "timeline", lembar: { jenis: "komentar", pos: "rani-kereta", awal: "hapus" } });
export const MomenKomentarLaporkan = buat({ mode: "timeline", lembar: { jenis: "komentar", pos: "rani-kereta", awal: "laporkan" } });
export const MomenKomentarKosong = buat({ mode: "timeline", lembar: { jenis: "komentar", pos: "laras-pagi", awal: "biasa" } });
export const MomenKomentarOffline = buat({ mode: "timeline", lembar: { jenis: "komentar", pos: "rani-kereta", awal: "offline" } });
export const MomenReaksi = buat({ mode: "timeline", lembar: { jenis: "reaksi", pos: "rani-kereta" } });
// Instan
export const MomenInstan = buat({ mode: "instan" });
export const MomenInstanBerikutnya = buat({ mode: "instan", indeksInstan: 1 });
export const MomenInstanMemuat = buat({ mode: "instan", keadaan: "memuat" });
export const MomenInstanKosong = buat({ mode: "instan", keadaan: "kosong" });
export const MomenInstanOffline = buat({ mode: "instan", keadaan: "offline" });
export const MomenInstanGalat = buat({ mode: "instan", keadaan: "galat" });
export const MomenInstanKomentar = buat({ mode: "instan", lembar: { jenis: "komentar", pos: "rani-kereta", awal: "biasa" } });
export const MomenInstanTerkirim = buat({ mode: "instan", toast: "terkirim" });
export const MomenInstanGagalSimpan = buat({ mode: "instan", toast: "gagal-simpan" });
