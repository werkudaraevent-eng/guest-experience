"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { EDITOR, PRATINJAU_BINGKAI, type Bingkai } from "../../../data";
import { GERAK, teks } from "../../../theme/Tema";
import { Ikon, Switch, TabSegmen, Tombol, useToast } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { RUTE, app } from "../../rute";
import { AksiFoto, IsianKeterangan, LembarTag, PilihanBingkai14, StatusGaleri, sesudah } from "./bagian";
import { ambilPilihan, simpanPilihan } from "./pilihan";
import s from "./unggah.module.css";

/*
 * Editor foto (halaman 14): 44997 beberapa foto, 45065 orang ditandai, 45114 Tag orang dengan daftar terbuka.
 * Foto 1 (tim) dan foto ditandai (grup) punya pratinjau per bingkai; foto lain tetap tampil apa adanya.
 * Revisi 19 Des: bila peserta memilih foto dari galeri HP (sudah diperkecil), editor menampilkan foto itu; bingkai
 * belum digambar di atas foto pilihan karena pratinjau bingkai di data hanya untuk foto contoh.
 */

export type VarianEditor = "beberapa" | "ditandai" | "tag";

function LayarEditor({ varian }: { varian: VarianEditor }) {
  const router = useRouter();
  const toast = useToast();
  const [pilihan] = useState(ambilPilihan);
  const pakaiPilihan = varian === "beberapa" && pilihan.length > 0;
  const daftarFoto = pakaiPilihan ? pilihan.map((f) => f.url) : EDITOR.fotoBanyak;
  const banyak = pakaiPilihan ? pilihan.length > 1 : varian === "beberapa";
  const [galeri, setGaleri] = useState(true);
  const [aktif, setAktif] = useState(0);
  const [bingkai, setBingkai] = useState<Bingkai>(varian === "ditandai" ? "label" : "tanpa");
  const [segmen, setSegmen] = useState<"tanda" | "filter">("tanda");
  const [semua, setSemua] = useState(false);
  const [lokasi, setLokasi] = useState(false);
  const [keterangan, setKeterangan] = useState("");
  const [tag, setTag] = useState<string[]>(varian === "tag" ? EDITOR.tagDipilih : []);
  const [jumlahTag, setJumlahTag] = useState(varian === "ditandai" ? EDITOR.jumlahDitandai : 0);
  const [lembarTag, setLembarTag] = useState(varian === "tag");
  const [terbang, setTerbang] = useState(false);
  const tutupTag = useCallback(() => setLembarTag(false), [setLembarTag]);

  const foto = pakaiPilihan
    ? daftarFoto[aktif]
    : banyak
      ? aktif === 0 ? PRATINJAU_BINGKAI.tim[bingkai] : EDITOR.fotoBanyak[aktif]
      : PRATINJAU_BINGKAI.grup[bingkai];
  const jumlahFoto = banyak ? daftarFoto.length : 1;
  const labelKirim = jumlahTag > 0 && !banyak ? `Kirim · ${jumlahTag} tag` : banyak ? `Kirim · ${jumlahFoto} foto` : "Kirim";

  const kirim = () => {
    setTerbang(true);
    sesudah(GERAK.lambat, () => {
      simpanPilihan([]);
      router.push(app(RUTE.momen));
      toast(galeri ? "Terkirim. Salinan asli juga tersimpan di HP." : "Terkirim.", "sukses");
    });
  };

  return (
    <div className={s.terang} data-versi="14">
      <div className={s.bilah}>
        <button type="button" className={s.tombolBulat} aria-label="Kembali ke kamera" onClick={() => { simpanPilihan([]); router.push(app("momen/kamera")); }}>
          <Ikon nama="caret-left" />
        </button>
        <h1 className={`${s.judul26} ${s.bilahJudul}`}>Foto baru</h1>
        <StatusGaleri nyala={galeri} onKetuk={() => setGaleri((g) => !g)} />
      </div>

      <div className={s.pratinjau} data-tinggi={banyak ? "216" : lembarTag ? "300" : "338"} data-terbang={terbang}>
        <img src={foto} alt={pakaiPilihan ? `Foto pilihanmu, ${aktif + 1} dari ${jumlahFoto}` : `Foto ${aktif + 1} dari ${jumlahFoto}, tanda ${bingkai}`} width={358} height={banyak ? 216 : 338} fetchPriority="high" />
        {banyak ? <span className={s.pilNomor}>Foto {aktif + 1} dari {jumlahFoto}</span> : null}
      </div>

      {banyak ? (
        <div className={s.deret} role="group" aria-label="Foto yang akan dikirim">
          {daftarFoto.map((f, i) => (
            <button key={f} type="button" aria-pressed={aktif === i} aria-label={`Foto ${i + 1}`} onClick={() => setAktif(i)}>
              <img src={f} alt="" width={78} height={64} />
            </button>
          ))}
        </div>
      ) : null}

      {(
        <>
          <TabSegmen label="Pengaturan foto" pilihan={[{ nilai: "tanda", label: "Tanda" }, { nilai: "filter", label: "Filter" }]} nilai={segmen} onPilih={setSegmen} />
          {segmen === "tanda" ? <PilihanBingkai14 nilai={bingkai} onPilih={setBingkai} /> : <p className={s.catatanFilter}>Pilihan filter belum ada di desain.</p>}
          {banyak ? (
            <div className={s.kartuSaklar}>
              <span className={teks.title}>Terapkan ke semua foto</span>
              <Switch nyala={semua} onUbah={setSemua} label="Terapkan ke semua foto" />
            </div>
          ) : null}
          <AksiFoto jumlahTag={jumlahTag} onTag={() => setLembarTag(true)} lokasi={lokasi} onLokasi={() => setLokasi((l) => !l)} />
          <IsianKeterangan nilai={keterangan} onUbah={setKeterangan} />
          <div className={s.spasi} />
          <Tombol penuh onClick={kirim} memuat={terbang}>{labelKirim}</Tombol>
        </>
      )}

      <LembarTag
        terbuka={lembarTag}
        onTutup={tutupTag}
        dipilihAwal={tag}
        onSelesai={(d) => {
          setTag(d);
          setJumlahTag(d.length);
          setLembarTag(false);
        }}
      />
    </div>
  );
}

export const EditorBeberapa = (_: PropsLayar) => <LayarEditor varian="beberapa" />;
export const EditorDitandai = (_: PropsLayar) => <LayarEditor varian="ditandai" />;
export const EditorTag = (_: PropsLayar) => <LayarEditor varian="tag" />;
