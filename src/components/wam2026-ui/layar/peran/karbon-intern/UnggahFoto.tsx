"use client";

import { useState, type ChangeEvent } from "react";
import { sesiHari } from "../../../data/agenda";
import { UNGGAH_INTERN } from "../../../data/peran";
import { teks } from "../../../theme/Tema";
import { Banner, BarisDaftar, Chip, Progres, Sheet, TopBar, useToast, type NadaChip, type IconName } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { BarisIkon, gabung } from "./Bersama";
import { ANTREAN_UNGGAH, ANTREAN_UNGGAH_OFFLINE, TEKS_UNGGAH, type BarisUnggah } from "./data-lokal";
import s from "./karbon-intern.module.css";

/*
 * [83182] Intern · Unggah foto dokumentasi, [83267] antre offline.
 * Tanpa unggah asli: memilih berkas hanya menambah baris antrean di state lokal, tidak dikirim ke mana pun.
 */

const CHIP: Record<BarisUnggah["status"], { nada: NadaChip; ikon: IconName }> = {
  Mengirim: { nada: "primary", ikon: "timer" },
  Antre: { nada: "peringatan", ikon: "cloud-slash" },
  Terkirim: { nada: "sukses", ikon: "check-circle" },
};

const ALBUM = sesiHari(2).map((x) => ({ id: x.id, judul: x.judul, info: `Album dokumentasi · Hari 2, ${x.mulai}` }));

function TombolBerkas({ label, utama, kamera, onPilih }: { label: string; utama?: boolean; kamera?: boolean; onPilih: (e: ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <label className={gabung(s.berkas, utama ? s.berkasUtama : s.berkasKedua)}>
      <span className={s.tombolBerkas}>{label}</span>
      <input type="file" accept="image/*" multiple={!kamera} capture={kamera ? "environment" : undefined} aria-label={label} onChange={onPilih} />
    </label>
  );
}

export function UnggahFoto({ offline }: { offline?: boolean }) {
  const toast = useToast();
  const [album, setAlbum] = useState<{ judul: string; info: string }>({ judul: UNGGAH_INTERN.album, info: UNGGAH_INTERN.keterangan });
  const [pilihAlbum, setPilihAlbum] = useState(false);
  const [tambahan, setTambahan] = useState<BarisUnggah[]>([]);
  const dasar = offline ? ANTREAN_UNGGAH_OFFLINE : ANTREAN_UNGGAH;
  const antrean = [...tambahan, ...dasar];
  const total = UNGGAH_INTERN.total + tambahan.length;
  const menunggu = UNGGAH_INTERN.menunggu + tambahan.length;

  const pilih = (e: ChangeEvent<HTMLInputElement>) => {
    const berkas = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!berkas.length) return;
    setTambahan((d) => [...berkas.map((f) => ({ berkas: f.name, status: "Antre" as const, info: offline ? "Tersimpan di HP" : "Menunggu giliran" })), ...d]);
    toast(`${berkas.length} foto masuk antrean`, "info");
  };

  return (
    <>
      <TopBar judul="Unggah foto" kembaliKe={app(RP.beranda)} />
      <div className={s.layar}>
        {offline ? <Banner jenis="offline">{UNGGAH_INTERN.offline}</Banner> : <p className={gabung(teks.bodyS, s.redup)}>{TEKS_UNGGAH.keterangan}</p>}
        <div className={s.daftar}>
          <BarisIkon
            ikon={{ ui: "images" }}
            judul={album.judul}
            sub={album.info}
            kanan={<span className={gabung(s.tautanTeks, s.tautanMerah)} aria-hidden>Ganti</span>}
            onClick={() => setPilihAlbum(true)}
            label={`Ganti album, sekarang ${album.judul}`}
            tanpaPanah
          />
        </div>
        {!offline ? (
          <section className={s.kartu} aria-label="Kemajuan kirim">
            <div className={s.kepalaKemajuan}>
              <p className={teks.heading3}>Sedang mengirim</p>
              <p className={teks.titleS}>{UNGGAH_INTERN.terkirim} dari {total}</p>
            </div>
            <Progres nilai={UNGGAH_INTERN.terkirim / total} label="Foto terkirim" />
            <p className={gabung(teks.bodyS, s.redup)}>{UNGGAH_INTERN.terkirim} terkirim · {UNGGAH_INTERN.gagal} gagal · {menunggu} menunggu</p>
          </section>
        ) : null}
        <ul className={s.daftar} aria-label="Antrean foto" style={{ margin: 0, padding: 0, listStyle: "none" }}>
          {antrean.map((b, i) => (
            <li key={`${b.berkas}-${i}`} className={s.barisFoto}>
              <span className={s.foto} aria-hidden />
              <span className={s.barisTeks}>
                <span className={teks.title}>{b.berkas}</span>
                <span className={gabung(teks.bodyS, s.redup)}>{b.info}</span>
              </span>
              <Chip nada={CHIP[b.status].nada} ikon={CHIP[b.status].ikon}>{b.status}</Chip>
            </li>
          ))}
        </ul>
        {offline ? <p className={gabung(teks.bodyS, s.redup)}>{TEKS_UNGGAH.jangan}</p> : null}
        <TombolBerkas label="Ambil foto" utama kamera onPilih={pilih} />
        <TombolBerkas label="Pilih dari galeri" onPilih={pilih} />
      </div>
      <Sheet terbuka={pilihAlbum} onTutup={() => setPilihAlbum(false)} judul="Ganti album" varian="formulir">
        <div className={s.pilihanAlbum}>
          {ALBUM.map((a) => (
            <BarisDaftar
              key={a.id}
              ikon="images"
              judul={a.judul}
              info={a.info}
              tanpaPanah
              kanan={a.judul === album.judul ? <Chip nada="sukses" ikon="check-circle">Dipilih</Chip> : undefined}
              onClick={() => {
                setAlbum({ judul: a.judul, info: a.info });
                setPilihAlbum(false);
              }}
            />
          ))}
        </div>
      </Sheet>
    </>
  );
}

export const InternUnggah = () => <UnggahFoto />;
export const InternUnggahOffline = () => <UnggahFoto offline />;
