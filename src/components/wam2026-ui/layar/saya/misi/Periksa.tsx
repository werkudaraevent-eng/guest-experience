"use client";

import { useRouter } from "next/navigation";
import { useDemo } from "../../../shell/Demo";
import { teks } from "../../../theme/Tema";
import { Tombol } from "../../../ui";
import { RUTE, app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { BarisSyarat, TopBarMisi, gabung } from "./bersama";
import { ambilTag, catatKiriman } from "./alur";
import { FOTO_KV, PISAH, cariMisi, modeTandai, syaratMisi, temanSekelompok } from "./data-lokal";
import s from "./misi.module.css";

/**
 * Langkah 3 dari 3: Periksa sebelum kirim [24522]. Syarat terpenuhi (foto langsung, tag) dan syarat yang dinilai panitia.
 * Kirim mencatat kiriman untuk sesi ini lalu membuka Foto terkirim [34747].
 */
export function Periksa({ param, idMisi }: PropsLayar & { idMisi?: string }) {
  const router = useRouter();
  const { jam } = useDemo();
  const id = idMisi ?? param.id;
  const misi = cariMisi(id);
  if (!misi) return null;
  const mode = modeTandai(misi);
  const jumlahTeman = temanSekelompok().length;
  const tag = ambilTag(id) ?? (mode === "semua" ? temanSekelompok().map((o) => o.id) : ["", ""]);
  const terpenuhi: { judul: string; isi: string }[] = [{ judul: "Foto langsung dari kamera", isi: "Diambil dari kamera aplikasi, bukan dari galeri." }];
  if (mode === "semua") terpenuhi.push({ judul: "Tandai teman sekelompok", isi: `${tag.length} dari ${jumlahTeman} teman ditandai.` });
  if (mode === "dua") terpenuhi.push({ judul: "Tandai teman sekelompok", isi: `${tag.length} dari 2 teman ditandai.` });
  if (mode === "lain") terpenuhi.push({ judul: "Tandai 2 rekan dari kelompok lain", isi: `${tag.length} dari 2 rekan ditandai.` });
  const dinilai = syaratMisi(misi).find((sy) => sy.judul === "Dinilai panitia");

  const kirim = () => {
    catatKiriman(id, jam);
    router.push(app(`${RUTE.misi}/terkirim`));
  };

  return (
    <div>
      <TopBarMisi judul="Kirim bukti" gear />
      <div className={s.kepala}>
        <p className={gabung(teks.kicker, s.kicker2)}>LANGKAH 3 DARI 3</p>
        <h2 className={teks.heading1}>Periksa sebelum kirim</h2>
        <p className={gabung(teks.bodyM, s.redup)}>Syarat yang belum terpenuhi harus dibereskan dulu.</p>
      </div>
      <div className={s.periksaFoto}>
        <img src={FOTO_KV} alt={`Foto untuk misi ${misi.judul}`} width={358} height={200} className={s.foto} />
      </div>
      <p className={gabung(teks.label, s.labelSeksi)}>{`TERPENUHI${PISAH}${terpenuhi.length}`}</p>
      <ul className={s.daftarPeriksa}>
        {terpenuhi.map((t) => <BarisSyarat key={t.judul} ikon="check-circle" judul={t.judul} isi={t.isi} />)}
      </ul>
      {dinilai ? (
        <>
          <p className={gabung(teks.label, s.labelSeksi)}>{`DINILAI PANITIA${PISAH}1`}</p>
          <ul className={s.daftarPeriksa}>
            <BarisSyarat ikon="hourglass-medium" judul={dinilai.isi.replace(/\.$/, "")} isi="Panitia menilai setelah foto dikirim." />
          </ul>
        </>
      ) : null}
      <div className={s.bawah}>
        <Tombol penuh onClick={kirim}>{`Kirim untuk Paralayang${PISAH}+${misi.poin} poin`}</Tombol>
      </div>
    </div>
  );
}
