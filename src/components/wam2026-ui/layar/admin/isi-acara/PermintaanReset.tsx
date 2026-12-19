"use client";

import { useEffect, useState } from "react";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, Tombol } from "../../../ui";
import { Dialog, HalamanKelola, KartuAdmin, KepalaKartu, MemuatBaris, gayaAdmin as k, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { Pemberitahuan, gabung } from "./Bagian";
import { RESET_MENUNGGU, RESET_SELESAI, TEKS_RESET, WAKTU_TANGANI, type PermintaanReset as Permintaan, type SelesaiReset } from "./data-lokal";
import { TAB_PANITIA } from "./PanitiaWam";
import s from "./isi-acara.module.css";

/*
 * Panitia WAM → Permintaan reset (desain 34): Permintaan reset 87640, Konfirmasi atur ulang password 87906,
 * Reset selesai 88182, Permintaan reset kosong 88446.
 * Tiruan: tidak ada password, tidak ada email, tidak ada yang disimpan. Reset hanya memindahkan baris di memori.
 */

const jumlah = (n: number) => `${n} permintaan`;

export function PermintaanReset() {
  const keadaan = useKeadaanDemo();
  const [tos, tampilkanTos] = useTos();
  const [menunggu, setMenunggu] = useState<Permintaan[]>(RESET_MENUNGGU);
  const [selesai, setSelesai] = useState<SelesaiReset[]>(RESET_SELESAI);
  const [konfirmasi, setKonfirmasi] = useState<Permintaan | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- keadaan demo dari ?keadaan= baru ada sesudah mount (hidrasi); tangani() juga memasang tos ber-timer
    if (keadaan === "kosong") { setMenunggu([]); setSelesai([]); }
    if (keadaan === "konfirmasi") setKonfirmasi(RESET_MENUNGGU[0]);
    if (keadaan === "selesai") tangani(RESET_MENUNGGU[0], "Direset");
    if (keadaan === "memuat") setMemuat(true);
    // tangani stabil untuk keadaan demo; sengaja hanya bergantung pada keadaan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keadaan]);

  function tangani(p: Permintaan, hasil: SelesaiReset["hasil"]) {
    setMenunggu((d) => d.filter((x) => x.id !== p.id));
    setSelesai((d) => [{ id: `${p.id}-baru`, nama: p.nama, email: p.email, hasil, ditangani: WAKTU_TANGANI }, ...d.filter((x) => x.id !== `${p.id}-baru`)]);
    if (hasil === "Direset") setBanner(TEKS_RESET.berhasil(p.nama));
    else tampilkanTos(`Permintaan ${p.nama === "Email tidak terdaftar" ? p.email : p.nama} ditolak.`);
  }

  function muatUlang() {
    setMemuat(true);
    setTimeout(() => setMemuat(false), 600);
  }

  return (
    <HalamanKelola
      remah={["WAM", "Persiapan", "Panitia WAM", "Permintaan reset"]}
      judul="Panitia WAM"
      keterangan="Panitia acara WAM, dengan seksinya. Terpisah dari panitia Pra WAM: peran Panitia di Admin Pra WAM tidak berlaku di aplikasi WAM 2026."
      tab={TAB_PANITIA(menunggu.length)}
    >
      {banner ? <Pemberitahuan jenis="sukses">{banner}</Pemberitahuan> : null}

      <KartuAdmin>
        <KepalaKartu
          judul={<>Menunggu jawaban <span className={gabung(teks.bodyS, k.redup)}>{jumlah(menunggu.length)}</span></>}
          aksi={<Tombol varian="secondary" onClick={muatUlang} memuat={memuat}>Muat ulang</Tombol>}
        />
        <p className={gabung(teks.bodyS, k.redup)}>{TEKS_RESET.penjelasan}</p>
        {memuat ? (
          <div className={s.formKolom}><MemuatBaris label="Memuat permintaan" /><MemuatBaris label="Memuat permintaan" /></div>
        ) : menunggu.length === 0 ? (
          <p className={gabung(teks.bodyM, k.redup)}>{TEKS_RESET.kosongMenunggu}</p>
        ) : (
          <div>
            {menunggu.map((p) => {
              const bisaReset = !p.catatan;
              return (
                <div key={p.id} className={s.permintaan}>
                  <span className={s.permintaanAvatar} aria-hidden>{p.inisial}</span>
                  <div className={s.permintaanIsi}>
                    <div className={s.permintaanNama}>
                      <span className={gabung(teks.title, !bisaReset && p.nama === "Email tidak terdaftar" && k.redup)}>{p.nama}</span>
                      <Chip nada="peringatan" ikon="hourglass-medium">Menunggu</Chip>
                    </div>
                    <span className={gabung(teks.bodyS, k.redup)}>
                      {[p.email, `diminta ${p.diminta}`, p.departemen].filter(Boolean).join(" · ")}
                    </span>
                    {p.alasan ? <p className={s.permintaanAlasan}>{p.alasan}</p> : null}
                    {p.catatan ? (
                      <p className={s.permintaanCatatan}><Ikon nama="info" ukuran={20} />{p.catatan}</p>
                    ) : null}
                  </div>
                  <div className={s.permintaanAksi}>
                    <Tombol varian="secondary" onClick={() => tangani(p, "Ditolak")} aria-label={`Tolak permintaan ${p.nama}`}>Tolak</Tombol>
                    <Tombol disabled={!bisaReset} onClick={() => setKonfirmasi(p)} aria-label={`Reset password ${p.nama}`}>Reset password</Tombol>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </KartuAdmin>

      <KartuAdmin>
        <KepalaKartu judul={<>Selesai 30 hari terakhir <span className={gabung(teks.bodyS, k.redup)}>{jumlah(selesai.length)}</span></>} />
        {selesai.length === 0 ? (
          <p className={gabung(teks.bodyM, k.redup)}>{TEKS_RESET.kosongSelesai}</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className={s.tabelPolos}>
              <thead>
                <tr><th scope="col">Nama</th><th scope="col">Email</th><th scope="col">Hasil</th><th scope="col">Ditangani</th></tr>
              </thead>
              <tbody>
                {selesai.map((r) => (
                  <tr key={r.id}>
                    <td className={s.selNama}>{r.nama}</td>
                    <td className={s.selRedup}>{r.email}</td>
                    <td>{r.hasil === "Direset" ? <Chip nada="sukses" ikon="check-circle">Direset</Chip> : <Chip nada="netral" ikon="x">Ditolak</Chip>}</td>
                    <td className={s.selRedup}>{r.ditangani}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </KartuAdmin>

      <Dialog
        terbuka={konfirmasi !== null}
        onTutup={() => setKonfirmasi(null)}
        judul="Atur ulang password?"
        kaki={
          <>
            <Tombol varian="secondary" onClick={() => setKonfirmasi(null)}>Batal</Tombol>
            <Tombol varian="danger" onClick={() => { if (konfirmasi) tangani(konfirmasi, "Direset"); setKonfirmasi(null); }}>Atur ulang</Tombol>
          </>
        }
      >
        {konfirmasi ? <p>{TEKS_RESET.konfirmasi(konfirmasi.nama, konfirmasi.email)}</p> : null}
      </Dialog>
      {tos}
    </HalamanKelola>
  );
}
