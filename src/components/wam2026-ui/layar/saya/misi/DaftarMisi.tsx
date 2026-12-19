"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CATATAN_MISI_MANDIRI, RANI_ANGKA } from "../../../data";
import { teks } from "../../../theme/Tema";
import { Avatar, Banner, LencanaKelompok, TabSegmen, Tombol } from "../../../ui";
import { RUTE, app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { HeaderMisi, KartuMisi, gabung } from "./bersama";
import {
  PISAH,
  anggotaKartu,
  barisMisi,
  cariMisi,
  cariKelompok,
  jumlahPoin,
  kelompokDaftar,
  seksiStatus,
  tambahanPanitia,
  type BarisMisi,
  type KeadaanDaftar,
  type Seksi,
  type TabMisi,
} from "./data-lokal";
import s from "./misi.module.css";

type Filter = "semua" | "belum" | "berhasil";

const JUDUL_SEKSI: Record<Seksi, string> = { belum: "BELUM DIKERJAKAN", menunggu: "MENUNGGU DICEK", berhasil: "BERHASIL" };
const AKHIR_SEKSI: Record<Seksi, string> = { belum: "poin masih tersedia", menunggu: "poin sedang dicek", berhasil: "poin sudah masuk" };

/**
 * Daftar misi peserta. Tab Kelompok [23111] dan Mandiri [119802], filter Semua, Belum, Berhasil.
 * Keadaan: offline [23753], tanpa kiriman [23660], filter tanpa isi [37002], baru pindah kelompok [23583].
 */
export function DaftarMisi({ tab = "kelompok", keadaan = "normal" }: PropsLayar & { tab?: TabMisi; keadaan?: KeadaanDaftar }) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>(keadaan === "filter-kosong" ? "berhasil" : "semua");
  const [pindahDibaca, setPindahDibaca] = useState(false);

  const kelompokku = kelompokDaftar(keadaan);
  const kel = cariKelompok(kelompokku);
  const baris = barisMisi(tab, keadaan);
  const per: Record<Seksi, BarisMisi[]> = { belum: [], menunggu: [], berhasil: [] };
  for (const b of baris) per[seksiStatus(b.st)].push(b);
  const jumlahBelum = per.belum.length + per.menunggu.length;
  const poinBerhasil = jumlahPoin(per.berhasil);
  const mandiri = tab === "mandiri";
  const nolKiriman = keadaan === "tanpa-kiriman" || keadaan === "filter-kosong";

  const header = mandiri
    ? { chip: "Poin pribadi", eyebrow: `SHAPING TOMORROW${PISAH}MISI MANDIRI`, sapaan: "Halo, Rani. Misi ini kamu kerjakan sendiri.", angka: String(poinBerhasil), ringkas: `dari ${per.berhasil.length} misi mandiri yang berhasil` }
    : nolKiriman
      ? { chip: "Belum ada poin", angka: "0", ringkas: `0 dari ${baris.length} misi berhasil${PISAH}+${jumlahPoin(baris)} poin masih tersedia` }
      : keadaan === "baru-pindah"
        ? { chip: `${per.berhasil.length} dari ${baris.length} selesai`, angka: String(poinBerhasil + tambahanPanitia(kelompokku)), ringkas: `${poinBerhasil} dari misi kelompok${PISAH}${tambahanPanitia(kelompokku)} tambahan panitia` }
        : { chip: `${per.berhasil.length} dari ${baris.length} selesai`, angka: String(poinBerhasil), ringkas: `dari ${per.berhasil.length} misi kelompok yang berhasil` };

  const tampil: Seksi[] = filter === "berhasil" ? ["berhasil"] : filter === "belum" ? ["belum", "menunggu"] : ["belum", "menunggu", "berhasil"];
  const anggota = anggotaKartu(kelompokku, keadaan);
  const jumlahAnggota = anggota.length - (keadaan === "baru-pindah" ? 1 : 0);
  const bisaDibuka = (b: BarisMisi) => !mandiri && keadaan !== "offline" && (b.st.status === "belum" || b.st.status === "ditolak" || b.st.status === "menunggu");
  const kartuKelompok = (
    <>
      <div className={s.identitas}>
        <LencanaKelompok kelompok={kel} />
        <div className={s.identitasTeks}>
          <span className={teks.title}>{kel.nama}</span>
          <span className={gabung(teks.bodyS, s.redup)}>{`Kelompok ${kel.nomor}${PISAH}${jumlahAnggota} orang`}</span>
        </div>
      </div>
      <div className={s.anggota} aria-label={`Anggota ${kel.nama}`}>
        {anggota.slice(0, 6).map((o) => <Avatar key={o.id} inisial={o.inisial} nama={o.panggilan} ukuran={32} />)}
        {anggota.length > 6 ? <span className={gabung(teks.label, s.lebih)} aria-label={`${anggota.length - 6} anggota lain`}>+{anggota.length - 6}</span> : null}
      </div>
    </>
  );

  return (
    <div>
      <HeaderMisi
        chip={header.chip}
        eyebrow={header.eyebrow ?? `SHAPING TOMORROW${PISAH}MISI KELOMPOK`}
        sapaan={header.sapaan ?? `Halo, ${kel.nama}. Ayo kumpulkan poin bareng.`}
        angka={header.angka}
        ringkas={header.ringkas}
      />
      <div className={s.isi}>
        {keadaan === "baru-pindah" && !pindahDibaca ? (
          <div className={s.catatanPindah} role="status">
            <p className={teks.bodyM}>Kamu pindah dari Paralayang ke Coban Rondo. Poin yang sudah masuk tetap milik Paralayang.</p>
            <Tombol varian="quiet" className={s.tombolMengerti} onClick={() => setPindahDibaca(true)}>Mengerti</Tombol>
          </div>
        ) : null}
        {keadaan === "normal" || mandiri ? (
          <TabSegmen
            label="Jenis misi"
            pilihan={[{ nilai: "kelompok", label: "Kelompok" }, { nilai: "mandiri", label: "Mandiri" }]}
            nilai={tab}
            onPilih={(t) => router.push(app(t === "mandiri" ? `${RUTE.misi}/mandiri` : RUTE.misi))}
          />
        ) : null}
        {keadaan === "offline" ? <Banner jenis="offline">Offline. Poin terakhir 08.20. Kirim foto butuh internet.</Banner> : null}
        {keadaan === "tanpa-kiriman" ? <Banner jenis="info">Belum ada kiriman dari Paralayang. Anggota mana pun boleh mengirim foto untuk kelompok.</Banner> : null}

        {mandiri ? null : keadaan === "baru-pindah" ? (
          <div className={s.kartu}>{kartuKelompok}</div>
        ) : (
          <Link href={app(`${RUTE.misi}/progres`)} className={s.kartu} aria-label={`${kel.nama}, lihat progres kelompok`}>{kartuKelompok}</Link>
        )}

        {keadaan === "tanpa-kiriman" ? null : (
          <div className={s.filter} role="group" aria-label="Saring misi">
            {([["semua", `Semua ${baris.length}`], ["belum", `Belum ${jumlahBelum}`], ["berhasil", `Berhasil ${per.berhasil.length}`]] as const).map(([f, label]) => (
              <button key={f} type="button" className={gabung(teks.label, s.chipFilter)} aria-pressed={filter === f} onClick={() => setFilter(f)}>{label}</button>
            ))}
          </div>
        )}

        {tampil.map((seksi) => {
          const isi = per[seksi];
          if (isi.length === 0 && seksi === "menunggu") return null;
          return (
            <section key={seksi} className={s.seksi} aria-label={JUDUL_SEKSI[seksi]}>
              <div className={s.kepalaSeksi}>
                <h2 className={gabung(teks.label, s.redup)}>{`${JUDUL_SEKSI[seksi]}${PISAH}${isi.length}`}</h2>
                <span className={gabung(teks.bodyS, s.redup)}>{`+${jumlahPoin(isi)} ${AKHIR_SEKSI[seksi]}`}</span>
              </div>
              {isi.length === 0 ? (
                <div className={s.kotakLembut} data-hias="true">
                  <span className={gabung(teks.titleS, s.teks1)}>{filter === "semua" ? "Belum ada yang berhasil" : "Belum ada misi di bagian ini."}</span>
                  {filter === "semua" ? <span className={gabung(teks.bodyS, s.redup)}>Coba mulai dari foto bareng teman sekamar.</span> : null}
                  <span className={s.gelembungKotak} aria-hidden />
                </div>
              ) : (
                isi.map((b) => (
                  <KartuMisi key={b.misi.id} misi={b.misi} st={b.st} tampilPengirim={!mandiri} href={bisaDibuka(b) ? app(RUTE.detailMisi(b.misi.id)) : undefined} />
                ))
              )}
            </section>
          );
        })}

        {mandiri ? (
          <div className={s.kotakLembut}>
            <p className={gabung(teks.kicker, s.kickerDeep)}>{CATATAN_MISI_MANDIRI.judul}</p>
            <p className={gabung(teks.titleS, s.teks1)}>{CATATAN_MISI_MANDIRI.isi}</p>
            <p className={gabung(teks.bodyS, s.redup)}>{CATATAN_MISI_MANDIRI.sub}</p>
          </div>
        ) : keadaan === "normal" || keadaan === "offline" ? (
          <>
            <div className={s.kartu} style={{ gap: 8 }}>
              <p className={gabung(teks.label, s.redup)}>MISI MANDIRIMU</p>
              <p className={teks.title}>Masuk ke poin pribadimu</p>
              <p className={gabung(teks.bodyS, s.redup)}>Misi mandiri dikerjakan sendiri dan dicatat atas namamu. Daftarnya ada di tab Mandiri.</p>
              <div className={s.duaKolom}>
                <div className={s.kolom}><span className={gabung(teks.label, s.redup)}>SELESAI</span><span className={teks.titleS}>{`${RANI_ANGKA.misiMandiriSelesai} dari ${RANI_ANGKA.misiMandiriTotal} misi`}</span></div>
                <div className={s.kolom}><span className={gabung(teks.label, s.redup)}>POINMU</span><span className={teks.titleS}>{`+${RANI_ANGKA.poinMisiMandiri} poin`}</span></div>
              </div>
            </div>
            <div className={s.kotakLembut}>
              <p className={gabung(teks.kicker, s.kickerDeep)}>KONTRIBUSIMU</p>
              <p className={gabung(teks.titleS, s.teks1)}>{`Kamu ikut mengirim ${RANI_ANGKA.kontribusi.misiDikirim} dari ${RANI_ANGKA.kontribusi.dariBerhasil} misi yang berhasil. Poinnya milik ${kel.nama}.`}</p>
              <p className={gabung(teks.bodyS, s.redup)}>{`${RANI_ANGKA.kontribusi.misi.map((id) => cariMisi(id)?.judul).join(" dan ")}.`}</p>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
