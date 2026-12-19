"use client";

import { KLASEMEN_TERKUNCI } from "../../../data/klasemen";
import { teks } from "../../../theme/Tema";
import { Ikon, TopBar } from "../../../ui";
import { RUTE, app } from "../../rute";
import { Pesan, Status } from "./bagian";
import { progresTerkunci } from "./data-lokal";
import { IkonListChecks } from "./ikon-lokal";
import s from "./klasemen.module.css";

/** Frame 79112 · Klasemen P01a, terkunci sebelum Award Night (Hari 3 pukul 18.00). */
export function KlasemenTerkunci() {
  const k = KLASEMEN_TERKUNCI;
  return (
    <>
      <TopBar judul="Klasemen WAM" kembaliKe={app(RUTE.saya)} />
      <div className={s.isi}>
        <section className={s.kartu} aria-labelledby="judul-terkunci">
          <span className={s.ikonBesar} aria-hidden><Ikon nama="lock-simple" ukuran={32} /></span>
          <h2 id="judul-terkunci" className={teks.heading2}>{k.judul}</h2>
          <p className={teks.bodyM}>{k.waktu}</p>
          <p className={`${teks.bodyS} ${s.redup}`}>{k.teks}</p>
          <Status ikon="lock-simple">{k.chip}</Status>
        </section>

        <h2 className={teks.heading3}>{k.judulProgres}</h2>
        <ul className={s.daftar}>
          {progresTerkunci().map((p) => (
            <li key={p.judul} className={s.daftarItem}>
              <span className={s.teksBlok}>
                <span className={teks.title}>{p.judul}</span>
                <span className={`${teks.bodyS} ${s.redup}`}>{p.keterangan}</span>
              </span>
              <span className={`${s.keadaan} ${teks.bodyS}`}>
                {p.misi ? <IkonListChecks ukuran={16} /> : <span className={s.ikonSukses}><Ikon nama="check-circle" ukuran={16} /></span>}
                {p.ikut}
              </span>
              <span className={`${s.keadaan} ${teks.bodyS}`}>
                <Ikon nama="lock-simple" ukuran={16} />
                {p.status}
              </span>
            </li>
          ))}
        </ul>

        <Pesan ikon="trophy">{k.catatanHadiah}</Pesan>
        <Pesan ikon="users-three">{k.catatanWlm}</Pesan>
      </div>
    </>
  );
}
