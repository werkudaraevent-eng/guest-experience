"use client";

import Link from "next/link";
import { DAFTAR_PERAN } from "../data/keadaan";
import { AREA_APP, SEMUA_LAYAR_ADMIN } from "../layar";
import { admin, app } from "../layar/rute";
import { Tema, teks } from "../theme/Tema";
import s from "./indeks.module.css";

function tautanApp(pola: string, peran: string, hari?: string) {
  const q = new URLSearchParams({ peran, ...(hari ? { hari } : {}) });
  return `${app(pola)}?${q.toString()}`;
}

/** Indeks dev-preview: semua layar yang sudah dibuat, dikelompokkan per peran, plus admin. */
export function Indeks() {
  const adaLayar = AREA_APP.some((a) => a.layar.length > 0);
  return (
    <Tema className={s.halaman}>
      <div className={s.wadah}>
        <p className={`${teks.kicker} ${s.redup}`}>DEV PREVIEW · DATA DUMMY</p>
        <h1 className={teks.displayL}>Aplikasi WAM 2026</h1>
        <p className={`${teks.bodyM} ${s.redup}`}>
          Klik-tembus dari desain FigCraft wam-2026-ui-baru. Semua data fiktif dan tidak ada yang disimpan. Peran dan keadaan hari bisa diganti lewat tombol Demo di pojok layar.
        </p>
        <div className={s.aksi}>
          <Link className={s.tombol} href={tautanApp("", "peserta", "hari-2")}>Buka aplikasi HP</Link>
          <Link className={s.tombolSekunder} href={admin("")}>Buka admin</Link>
        </div>

        {DAFTAR_PERAN.filter((p) => p.id !== "admin").map((p) => {
          const daftar = AREA_APP.flatMap((a) => a.layar.filter((l) => l.peran.includes(p.id)).map((l) => ({ ...l, area: a.judul })));
          return (
            <section key={p.id} className={s.grup}>
              <h2 className={teks.heading1}>{p.label}</h2>
              {daftar.length === 0 ? (
                <p className={`${teks.bodyS} ${s.redup}`}>Belum ada layar untuk peran ini.</p>
              ) : (
                <ul className={s.daftar}>
                  {daftar.map((l) => (
                    <li key={`${l.area}-${l.pola}-${l.frame}`}>
                      <Link href={tautanApp(l.contoh ?? l.pola, p.id, l.keadaan)} className={s.baris}>
                        <span className={teks.title}>{l.judul}</span>
                        <span className={`${teks.bodyS} ${s.redup}`}>{l.area} · frame {l.frame} · /{l.contoh ?? l.pola}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}

        <section className={s.grup}>
          <h2 className={teks.heading1}>Admin</h2>
          {SEMUA_LAYAR_ADMIN.length === 0 ? (
            <p className={`${teks.bodyS} ${s.redup}`}>Belum ada layar admin. Kerangka dan menu samping sudah bisa dibuka.</p>
          ) : (
            <ul className={s.daftar}>
              {SEMUA_LAYAR_ADMIN.map((l) => (
                <li key={`${l.pola}-${l.frame}`}>
                  <Link href={admin(l.contoh ?? l.pola)} className={s.baris}>
                    <span className={teks.title}>{l.judul}</span>
                    <span className={`${teks.bodyS} ${s.redup}`}>frame {l.frame} · /{l.contoh ?? l.pola}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        {adaLayar ? null : <p className={s.redup}>Belum ada layar terdaftar.</p>}
      </div>
    </Tema>
  );
}
