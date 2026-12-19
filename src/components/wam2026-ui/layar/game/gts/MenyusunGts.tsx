"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { GTS_CONTOH_MENYUSUN, type TingkatGts } from "../../../data/game-gts";
import { teks } from "../../../theme/Tema";
import { Ikon } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { app } from "../../rute";
import {
  FOTO_TINGKAT, JEDA_FOTO_UTUH, LAMA_INTIP, RUTE_GTS, aturanTingkat, hasilTingkat, labelTingkat, pasAwal, poinSebelum,
  simpanWaktu, useSimpanan,
} from "./alur";
import { URUTAN_TINGKAT, tingkatDariParam, buatSusunan, formatWaktu, jumlahPas, keDetik, kepingPas, selesai, sisiGrid, tukar } from "./puzzle";
import s from "./menyusun-gts.module.css";

/*
 * Menyusun (puzzle tukar keping) dan Foto utuh. Halaman 20:
 * 103498 P04 tingkat 1, 73975 P04b tingkat 2, 103843 P04e tingkat 3, 103964 P04f tingkat 4, 104149 P04g bonus,
 * 104736 P04c tahan intip, 104781 P04d sesudah intip dan lewat target, 103575 P05 Foto utuh.
 *
 * Main: ketuk satu keping (garis primary 4), ketuk keping lain untuk menukar. Waktu berjalan sampai foto utuh.
 * Tahan tombol intip untuk melihat foto utuh sekali per tingkat, paling lama 5 detik (jalur waktu di bawah foto).
 */

export type ModeMenyusun = "main" | "intip" | "lewat-target" | "foto-utuh";

/** Waktu di contoh P04c tahan intip (104736), tidak ada di data. */
const DETIK_INTIP = 52;

/** Ukuran papan desain: 352 (4x4), 350 (5x5), 348 (6x6), 350 (7x7), 344 (8x8). */
const lebarPapan = (n: number) => Math.floor(352 / n) * n;

function Tangga({ tingkat }: { tingkat: TingkatGts }) {
  const sekarang = URUTAN_TINGKAT.indexOf(tingkat);
  return (
    <ol className={s.tangga} aria-label="Tingkat">
      {URUTAN_TINGKAT.map((t, i) => {
        const aturan = aturanTingkat(t);
        const nama = t === "bonus" ? "Bonus" : String(t);
        const status = i < sekarang ? "selesai" : i === sekarang ? "aktif" : "nanti";
        return (
          <li key={nama} className={`${s.anakTangga} ${s[status]}`} aria-current={status === "aktif" ? "step" : undefined}>
            {status === "selesai" ? (
              <>
                <Ikon nama="check" ukuran={20} />
                <span className={s.sr}>Tingkat {nama} selesai</span>
              </>
            ) : (
              <span className={teks.title}>{nama}</span>
            )}
            <span className={`${teks.label} ${s.redup}`}>{aturan.keping}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Stat({ nilai, label }: { nilai: string | number; label: string }) {
  return (
    <div className={s.stat}>
      <span className={teks.numeralTile}>{nilai}</span>
      <span className={`${teks.bodyS} ${s.redup}`}>{label}</span>
    </div>
  );
}

function FotoPenuh({ tingkat }: { tingkat: TingkatGts }) {
  const f = FOTO_TINGKAT[String(tingkat)];
  return <img className={s.fotoPenuh} src={f.src} alt="" style={{ objectPosition: f.posisi }} width={352} height={352} />;
}

export function MenyusunGts({ tingkat, mode = "main" }: { tingkat: TingkatGts; mode?: ModeMenyusun }) {
  const router = useRouter();
  const simpanan = useSimpanan();
  const aturan = aturanTingkat(tingkat);
  const n = sisiGrid(aturan.keping);
  const foto = FOTO_TINGKAT[String(tingkat)];
  const contohLewat = GTS_CONTOH_MENYUSUN.find((c) => c.frame === 104781)!;

  const [susunan, setSusunan] = useState<number[]>(() => {
    if (mode === "foto-utuh") return Array.from({ length: aturan.keping }, (_, i) => i);
    const pas = mode === "lewat-target" ? Number(contohLewat.kepingPas.split("/")[0]) : pasAwal(tingkat);
    return buatSusunan(aturan.keping, aturan.keping * 7 + 1, pas);
  });
  const [detik, setDetik] = useState(() => (mode === "lewat-target" ? keDetik(contohLewat.waktu) : mode === "intip" ? DETIK_INTIP : 0));
  const [terpilih, setTerpilih] = useState<number | null>(null);
  const [fokus, setFokus] = useState(0);
  const [intipDipakai, setIntipDipakai] = useState(mode === "lewat-target");
  // Sisa lama intip dalam ms; null = tidak sedang mengintip. Desain P04c: 60% jalur tersisa.
  const [intipSisa, setIntipSisa] = useState<number | null>(mode === "intip" ? LAMA_INTIP * 1000 * 0.6 : null);
  const tombolRef = useRef<(HTMLButtonElement | null)[]>([]);
  const detikRef = useRef(detik);
  useEffect(() => {
    detikRef.current = detik;
  }, [detik]);

  const utuh = selesai(susunan);
  const detikTampil = mode === "foto-utuh" ? hasilTingkat(tingkat, simpanan).detik : detik;
  const cepat = detikTampil <= keDetik(aturan.target);
  const mengintip = intipSisa !== null;

  // Waktu berjalan sampai foto utuh.
  useEffect(() => {
    if (utuh || mode === "foto-utuh") return;
    const id = window.setInterval(() => setDetik((d) => d + 1), 1000);
    return () => window.clearInterval(id);
  }, [utuh, mode]);

  // Foto utuh: simpan waktu lalu ke layar Foto utuh.
  useEffect(() => {
    if (!utuh || mode === "foto-utuh") return;
    simpanWaktu(tingkat, detikRef.current);
    router.push(app(RUTE_GTS.fotoUtuh(tingkat)));
  }, [utuh, mode, tingkat, router]);

  // Layar Foto utuh lanjut sendiri ke Tebak (desain tanpa tombol).
  useEffect(() => {
    if (mode !== "foto-utuh") return;
    const id = window.setTimeout(() => router.push(app(RUTE_GTS.tebak(tingkat))), JEDA_FOTO_UTUH);
    return () => window.clearTimeout(id);
  }, [mode, tingkat, router]);

  const akhiriIntip = useCallback(() => {
    setIntipSisa(null);
    setIntipDipakai(true);
  }, []);

  // Jalur waktu intip berkurang tiap 100 ms; lepas tombol di mana pun mengakhiri intip.
  useEffect(() => {
    if (!mengintip) return;
    const id = window.setInterval(() => {
      setIntipSisa((ms) => (ms === null ? null : Math.max(0, ms - 100)));
    }, 100);
    window.addEventListener("pointerup", akhiriIntip);
    window.addEventListener("pointercancel", akhiriIntip);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("pointerup", akhiriIntip);
      window.removeEventListener("pointercancel", akhiriIntip);
    };
  }, [mengintip, akhiriIntip]);

  // Jalur waktu intip habis: akhiri intip (disesuaikan saat render).
  if (intipSisa === 0) {
    setIntipSisa(null);
    setIntipDipakai(true);
  }

  const mulaiIntip = () => {
    if (intipDipakai || mengintip || utuh) return;
    setTerpilih(null);
    setIntipSisa(LAMA_INTIP * 1000);
  };

  const ketuk = (slot: number) => {
    if (utuh || mengintip) return;
    setFokus(slot);
    if (terpilih === null) return setTerpilih(slot);
    if (terpilih === slot) return setTerpilih(null);
    setSusunan((sus) => tukar(sus, terpilih, slot));
    setTerpilih(null);
  };

  const geserFokus = (e: KeyboardEvent<HTMLDivElement>) => {
    const arah: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n };
    if (!(e.key in arah)) return;
    e.preventDefault();
    const baru = fokus + arah[e.key];
    if (baru < 0 || baru >= susunan.length) return;
    if ((e.key === "ArrowLeft" && fokus % n === 0) || (e.key === "ArrowRight" && fokus % n === n - 1)) return;
    setFokus(baru);
    tombolRef.current[baru]?.focus();
  };

  const lebar = lebarPapan(n);
  const pas = jumlahPas(susunan);
  const susunPoin = cepat ? aturan.susunCepat : aturan.susunLewat;

  return (
    <div className={s.layar}>
      <p className={`${teks.kicker} ${s.redup}`}>{labelTingkat(tingkat)} · {aturan.keping} KEPING</p>
      <Tangga tingkat={tingkat} />

      <div className={s.statBaris}>
        <Stat nilai={formatWaktu(detikTampil)} label="Waktu" />
        <Stat nilai={`${pas}/${aturan.keping}`} label="Keping pas" />
        <Stat nilai={poinSebelum(tingkat, simpanan)} label="Poin" />
      </div>

      <div className={s.target}>
        <span className={teks.bodyS}>{cepat ? `Selesai sebelum ${aturan.target}` : `Lewat target ${aturan.target}`}</span>
        <span className={`${s.pil} ${cepat ? s.pilAktif : s.pilMati}`}>Susun +{susunPoin}</span>
      </div>

      <div className={s.areaPapan}>
        {utuh ? (
          <div className={s.papan} style={{ width: `min(100%, ${lebar}px)` }}>
            <FotoPenuh tingkat={tingkat} />
            <span className={s.labelUtuh} role="status">
              <Ikon nama="check" ukuran={16} />
              Foto utuh
            </span>
          </div>
        ) : mengintip ? (
          <div className={s.papan} style={{ width: `min(100%, ${lebar}px)` }} role="img" aria-label="Foto utuh sedang diintip">
            <FotoPenuh tingkat={tingkat} />
            <span className={s.jalurIntip} aria-hidden>
              <span style={{ width: `${((intipSisa ?? 0) / (LAMA_INTIP * 1000)) * 100}%` }} />
            </span>
          </div>
        ) : (
          <div
            className={`${s.papan} ${s.grid}`}
            style={{ width: `min(100%, ${lebar}px)`, gridTemplateColumns: `repeat(${n}, 1fr)` }}
            role="group"
            aria-label={`Papan puzzle ${aturan.keping} keping. Ketuk dua keping untuk menukar.`}
            onKeyDown={geserFokus}
          >
            {susunan.map((keping, slot) => {
              const baris = Math.floor(keping / n);
              const kolom = keping % n;
              const benar = kepingPas(susunan, slot);
              return (
                <button
                  key={slot}
                  ref={(el) => {
                    tombolRef.current[slot] = el;
                  }}
                  type="button"
                  className={s.keping}
                  data-terpilih={terpilih === slot || undefined}
                  aria-pressed={terpilih === slot}
                  aria-label={`Keping baris ${Math.floor(slot / n) + 1} kolom ${(slot % n) + 1}${benar ? ", pas" : ""}`}
                  tabIndex={slot === fokus ? 0 : -1}
                  onClick={() => ketuk(slot)}
                >
                  <img
                    src={foto.src}
                    alt=""
                    draggable={false}
                    width={lebar}
                    height={lebar}
                    style={{ width: `${n * 100}%`, height: `${n * 100}%`, left: `${-kolom * 100}%`, top: `${-baris * 100}%`, objectPosition: foto.posisi }}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {intipDipakai && !mengintip ? (
        <button type="button" className={`${s.intip} ${s.intipMati}`} disabled>
          <Ikon nama="eye" ukuran={20} />
          <span className={teks.title}>Foto sudah dilihat</span>
          <span className={`${s.pil} ${s.pilMati}`}>Sisa 0</span>
        </button>
      ) : (
        <button
          type="button"
          className={s.intip}
          data-ditahan={mengintip || undefined}
          disabled={utuh && mode !== "foto-utuh" ? true : undefined}
          onPointerDown={(e) => {
            e.preventDefault();
            mulaiIntip();
          }}
          onKeyDown={(e) => {
            if ((e.key === " " || e.key === "Enter") && !e.repeat) {
              e.preventDefault();
              mulaiIntip();
            }
          }}
          onKeyUp={(e) => {
            if (e.key === " " || e.key === "Enter") akhiriIntip();
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <Ikon nama="eye" ukuran={20} />
          <span className={teks.title}>Tahan untuk lihat foto</span>
          <span className={`${s.pil} ${s.pilAktif}`}>Sisa 1</span>
        </button>
      )}
    </div>
  );
}

/* ---------- Pembungkus registri ---------- */

export const MenyusunGts1 = () => <MenyusunGts tingkat={1} />;
export const MenyusunGts2 = () => <MenyusunGts tingkat={2} />;
export const MenyusunGts3 = () => <MenyusunGts tingkat={3} />;
export const MenyusunGts4 = () => <MenyusunGts tingkat={4} />;
export const MenyusunGtsBonus = () => <MenyusunGts tingkat="bonus" />;
export const MenyusunGtsIntip = () => <MenyusunGts tingkat={2} mode="intip" />;
export const MenyusunGtsLewatTarget = () => <MenyusunGts tingkat={2} mode="lewat-target" />;

/** P05 Foto utuh: `foto-utuh/:tingkat`. */
export function FotoUtuhGts({ param }: PropsLayar) {
  const t = tingkatDariParam(param.tingkat) ?? 1;
  return <MenyusunGts key={String(t)} tingkat={t} mode="foto-utuh" />;
}
