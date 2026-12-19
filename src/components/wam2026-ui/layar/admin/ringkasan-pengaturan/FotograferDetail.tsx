"use client";

import { useMemo, useState } from "react";
import { cariOrang } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Chip, Tombol } from "../../../ui/dasar";
import type { PropsLayar } from "../../tipe";
import { Dialog, HalamanKelola, IkonAksi, KartuAdmin, useTos } from "../bersama/Kerangka";
import { DETAIL_FOTOGRAFER as D, FOTOGRAFER_AWAL, type AlbumDetail, type FotoDetail } from "./data-lokal";
import { KosongAdmin, TombolBahaya, TombolTeks, gayaLokal as l } from "./Lokal";
import f from "./fotografer.module.css";

const gabung = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");

/**
 * Admin · Fotografer · Detail (56931), pola `fotografer/:id`. Album bisa disembunyikan, ditampilkan, dan dihapus;
 * foto bisa disembunyikan, ditampilkan, dan dihapus; chip menyaring per album; Muat lagi menambah halaman berikutnya.
 * Desain hanya punya data Rizky; fotografer lain memakai data daftar dengan kisi foto kosong.
 */
export function FotograferDetail({ param }: PropsLayar) {
  const id = param.id ?? D.orang;
  const fg = FOTOGRAFER_AWAL.find((x) => x.orang === id);
  const nama = fg ? cariOrang(fg.orang).nama : "Fotografer";
  const punyaContoh = id === D.orang;

  const [album, setAlbum] = useState<AlbumDetail[]>(punyaContoh ? D.album : (fg?.album ?? []).map((a, i) => ({ id: `a${i}`, judul: a.judul, tampil: a.jumlah, disembunyikan: 0, albumTersembunyi: false })));
  const [foto, setFoto] = useState<FotoDetail[]>(punyaContoh ? D.foto : []);
  const [saring, setSaring] = useState("semua");
  const [jumlahTampil, setJumlahTampil] = useState(D.perHalaman);
  const [hapusAlbum, setHapusAlbum] = useState<AlbumDetail | null>(null);
  const [tos, tampilkanTos] = useTos();

  const tersaring = useMemo(() => foto.filter((x) => saring === "semua" || x.album === saring), [foto, saring]);
  const terlihat = tersaring.slice(0, jumlahTampil);
  const totalTersembunyi = punyaContoh ? album.reduce((n, a) => n + a.disembunyikan, 0) : (fg?.disembunyikan ?? 0);
  const filter = punyaContoh ? D.filter.filter((c) => c.id === "semua" || album.some((a) => a.id === c.id)) : [];

  function ubahAlbum(a: AlbumDetail) {
    const sembunyi = !a.albumTersembunyi;
    setAlbum((d) => d.map((x) => (x.id === a.id ? { ...x, albumTersembunyi: sembunyi } : x)));
    tampilkanTos(sembunyi ? `Album ${a.judul} disembunyikan dari aplikasi.` : `Album ${a.judul} tampil lagi di aplikasi.`);
  }

  function konfirmasiHapusAlbum() {
    if (!hapusAlbum) return;
    const a = hapusAlbum;
    setAlbum((d) => d.filter((x) => x.id !== a.id));
    setFoto((d) => d.filter((x) => x.album !== a.id));
    if (saring === a.id) setSaring("semua");
    setHapusAlbum(null);
    tampilkanTos(`Album ${a.judul} dihapus.`);
  }

  function ubahFoto(x: FotoDetail) {
    const geser = x.disembunyikan ? -1 : 1;
    setFoto((d) => d.map((y) => (y.id === x.id ? { ...y, disembunyikan: !y.disembunyikan } : y)));
    setAlbum((d) => d.map((a) => (a.id === x.album ? { ...a, disembunyikan: a.disembunyikan + geser, tampil: a.tampil - geser } : a)));
    tampilkanTos(x.disembunyikan ? "Foto tampil lagi di Momen." : "Foto disembunyikan dari Momen.");
  }

  function hapusFoto(x: FotoDetail) {
    setFoto((d) => d.filter((y) => y.id !== x.id));
    setAlbum((d) => d.map((a) => (a.id !== x.album ? a : x.disembunyikan ? { ...a, disembunyikan: a.disembunyikan - 1 } : { ...a, tampil: a.tampil - 1 })));
    tampilkanTos("Foto dihapus.");
  }

  const keterangan = fg ? `${fg.studio === "Tanpa nama studio" ? "Tanpa nama studio" : fg.studio} · ${fg.foto} foto` : undefined;

  return (
    <HalamanKelola remah={["WAM", "Untuk peserta", "Fotografer", nama]} judul={nama} keterangan={keterangan}>
      {fg ? (
        <div className={f.chipKepala}>
          <Chip nada={fg.status === "Aktif" ? "sukses" : fg.status === "Kedaluwarsa" ? "peringatan" : "netral"}>
            {fg.status === "Aktif" ? "Tautan aktif" : fg.status === "Kedaluwarsa" ? "Tautan kedaluwarsa" : "Tautan dicabut"}
          </Chip>
          {totalTersembunyi > 0 ? <Chip nada="peringatan">{`${totalTersembunyi} foto disembunyikan`}</Chip> : null}
        </div>
      ) : null}

      <h2 className={gabung(teks.heading2, f.judulBagian)}>Album</h2>
      <KartuAdmin tanpaPad>
        {album.length ? (
          <ul className={f.album}>
            {album.map((a) => (
              <li key={a.id} className={f.barisAlbum}>
                <div className={f.albumTeks}>
                  <span className={f.chipKepala}>
                    <span className={teks.title}>{a.judul}</span>
                    {a.albumTersembunyi ? <Chip nada="peringatan">Disembunyikan</Chip> : null}
                  </span>
                  <span className={gabung(teks.bodyS, l.redup)}>
                    {`${a.tampil} tampil · ${a.disembunyikan} foto disembunyikan${a.albumTersembunyi ? " · album disembunyikan dari aplikasi" : ""}`}
                  </span>
                </div>
                <div className={f.albumAksi}>
                  <TombolTeks onClick={() => ubahAlbum(a)}>{a.albumTersembunyi ? "Tampilkan album" : "Sembunyikan album"}</TombolTeks>
                  <TombolBahaya onClick={() => setHapusAlbum(a)} aria-label={`Hapus album ${a.judul}`}>Hapus album</TombolBahaya>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <KosongAdmin ikon="images" judul="Belum ada album" isi="Album muncul setelah fotografer mengunggah lewat tautannya." />
        )}
      </KartuAdmin>

      <h2 className={gabung(teks.heading2, f.judulBagian)}>Foto</h2>
      {filter.length ? (
        <div className={f.chipKepala} role="group" aria-label="Saring album">
          {filter.map((c) => (
            <Chip key={c.id} terpilih={saring === c.id} onClick={() => { setSaring(c.id); setJumlahTampil(D.perHalaman); }}>{c.label}</Chip>
          ))}
        </div>
      ) : null}
      {terlihat.length ? (
        <ul className={f.kisi}>
          {terlihat.map((x) => (
            <li key={x.id} className={f.foto}>
              <img src={D.foto_src} alt={`Foto ${x.jam} · ${x.label}`} width={160} height={120} loading="lazy" className={gabung(f.gambar, x.disembunyikan && f.gambarRedup)} />
              <span className={gabung(teks.bodyS, f.fotoTeks)}>{`${x.jam} · ${x.label}`}</span>
              {x.disembunyikan ? <span className={f.chipFoto}><Chip nada="peringatan">Disembunyikan</Chip></span> : null}
              <span className={f.fotoAksi}>
                <IkonAksi ikon={x.disembunyikan ? "eye" : "eye-slash"} label={x.disembunyikan ? `Tampilkan foto ${x.jam}` : `Sembunyikan foto ${x.jam}`} onClick={() => ubahFoto(x)} />
                <IkonAksi ikon="trash" label={`Hapus foto ${x.jam}`} onClick={() => hapusFoto(x)} />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <KartuAdmin><KosongAdmin ikon="images" judul="Belum ada foto" isi="Foto dari tautan unggah fotografer ini tampil di sini." /></KartuAdmin>
      )}
      {tersaring.length > jumlahTampil ? (
        <div><Tombol varian="secondary" onClick={() => setJumlahTampil((n) => n + D.perHalaman)}>Muat lagi</Tombol></div>
      ) : null}

      <Dialog
        terbuka={!!hapusAlbum}
        onTutup={() => setHapusAlbum(null)}
        judul={hapusAlbum ? `Hapus album ${hapusAlbum.judul}?` : ""}
        kaki={
          <>
            <Tombol varian="secondary" onClick={() => setHapusAlbum(null)}>Batal</Tombol>
            <Tombol varian="danger" onClick={konfirmasiHapusAlbum}>Hapus album</Tombol>
          </>
        }
      >
        Semua foto di album ini ikut terhapus dari Momen.
      </Dialog>
      {tos}
    </HalamanKelola>
  );
}
