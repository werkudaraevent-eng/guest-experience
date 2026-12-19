"use client";

import type { StatusMisiKelompok } from "../../../data";
import { teks } from "../../../theme/Tema";
import { KeadaanKosong, Tombol, TombolTautan } from "../../../ui";
import { RUTE, app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { BarisSyarat, TopBarMisi, gabung, ikonSyarat } from "./bersama";
import { FOTO_KV, PISAH, cariMisi, cariOrang, chipMisi, statusParalayang, syaratMisi } from "./data-lokal";
import s from "./misi.module.css";

/**
 * Detail misi kelompok untuk Paralayang. Belum dikirim [24350], ditolak [24425], dikirim anggota lain [24630].
 * `paksaBelum`: frame 24350 memakai Foto kelompok lengkap yang di data sudah berhasil, jadi ditampilkan sebagai belum.
 */
export function DetailMisi({ param, idMisi, paksaBelum }: PropsLayar & { idMisi?: string; paksaBelum?: boolean }) {
  const id = idMisi ?? param.id;
  const misi = cariMisi(id);
  const stData = statusParalayang(id);
  if (!misi || misi.jenis !== "kelompok" || !stData) {
    return (
      <div>
        <TopBarMisi judul="Detail misi" kembaliKe={app(RUTE.misi)} />
        <KeadaanKosong ikon="flag" judul="Misi belum dibuka" isi="Misi akan muncul di sini begitu panitia membukanya." />
      </div>
    );
  }
  const st: StatusMisiKelompok = paksaBelum ? { misi: id, status: "belum" } : stData;
  const maks = misi.maksKirim;
  const pengirim = st.dikirimOleh ? cariOrang(st.dikirimOleh).panggilan : undefined;
  const percobaan = st.percobaan ?? 0;
  const keKamera = app(`${RUTE.detailMisi(id)}/kamera`);

  return (
    <div>
      <TopBarMisi judul="Detail misi" kembaliKe={app(RUTE.misi)} gear />
      <div className={s.kepala}>
        <p className={gabung(teks.kicker, s.kicker2)}>{`MISI KELOMPOK${PISAH}PARALAYANG`}</p>
        <h2 className={teks.heading1}>{misi.judul}</h2>
        <p className={gabung(teks.bodyM, s.redup)}>{misi.keterangan}</p>
        <ul className={s.chips} aria-label="Syarat singkat">
          {chipMisi(misi).map((c) => <li key={c} className={gabung(teks.label, s.chipMisi)}>{c}</li>)}
        </ul>
        <p className={s.poinDetail}>
          <span className={gabung(teks.heading1, s.poinBesar)}>+{misi.poin}</span>
          <span className={gabung(teks.bodyS, s.redup)}>poin untuk Paralayang kalau disetujui</span>
        </p>
      </div>

      {st.status === "ditolak" ? (
        <div className={gabung(s.kotakStatus, s.kotakDitolak)} role="status">
          <p className={gabung(teks.titleS, s.judulStatus)}>{`Fotonya belum pas${PISAH}dikirim ${pengirim}`}</p>
          <p className={teks.bodyS}>{`Kata panitia: ${st.catatanPanitia ?? ""}`}</p>
        </div>
      ) : null}
      {st.status === "menunggu" ? (
        <div className={gabung(s.kotakStatus, s.kotakMenunggu)} role="status">
          <p className={teks.titleS}>{`Menunggu dicek panitia${PISAH}dikirim ${pengirim}`}</p>
          <p className={teks.bodyS}>{`${pengirim} mengirim foto ini untuk Paralayang pukul ${st.jamKirim}. Kelompok tidak perlu mengirim lagi.`}</p>
        </div>
      ) : null}

      <div className={s.contoh}>
        <div className={s.judulContoh}>
          <span className={teks.titleS}>Contoh foto</span>
          <span className={gabung(teks.label, s.draf)}>DRAF</span>
        </div>
        <img src={FOTO_KV} alt={`Contoh foto misi ${misi.judul}`} width={358} height={200} className={s.foto} />
      </div>

      <section className={s.syarat} aria-label="Syarat misi">
        <h2 className={teks.heading3}>Syarat misi</h2>
        <ul className={s.daftarSyarat}>
          {syaratMisi(misi).map((sy) => <BarisSyarat key={sy.judul} ikon={ikonSyarat(sy)} judul={sy.judul} isi={sy.isi} />)}
        </ul>
      </section>

      <div className={s.bawah}>
        {st.status === "menunggu" ? (
          <Tombol penuh disabled>Menunggu dicek panitia</Tombol>
        ) : st.status === "ditolak" ? (
          <TombolTautan penuh href={keKamera}>Kirim ulang</TombolTautan>
        ) : (
          <TombolTautan penuh href={keKamera}>Ambil foto untuk Paralayang</TombolTautan>
        )}
        <p className={gabung(teks.bodyS, s.catatanBawah)}>
          {st.status === "belum"
            ? `Belum ada kiriman${maks ? `${PISAH}Percobaan kelompok 0 dari ${maks}` : ""}`
            : maks ? `Percobaan kelompok ${percobaan} dari ${maks}` : `Percobaan kelompok ${percobaan}`}
        </p>
      </div>
    </div>
  );
}
