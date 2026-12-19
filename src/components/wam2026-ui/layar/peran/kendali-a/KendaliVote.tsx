"use client";

import { useCallback, useState } from "react";
import { VOTE_GAGAL, VOTE_KOSTUM, VOTE_SESI } from "../../../data/game-vote";
import { Tombol, TombolTautan, TopBar, useToast } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { BannerLokal, Bilah, Pil, SheetKonfirmasi } from "./Bersama";
import { VOTE_TEKS_KENDALI } from "./data-lokal";
import s from "./kendali-a.module.css";

/*
 * Panitia · Vote: A01 Kendali vote (109507), A02 Konfirmasi buka (109587), A03 Konfirmasi tutup (109658),
 * A04 Vote ditutup, hasil siap (109729), A05 Gagal menutup (109810).
 * State lokal per sesi vote. Tutup dan buka selalu lewat sheet konfirmasi. Coba lagi di banner gagal menutup vote.
 */

type AwalVote = "konfirmasi-buka" | "konfirmasi-tutup" | "ditutup" | "gagal";
type IdVote = "kostum-terbaik" | "foto-terbaik";
type Status = { dibuka: boolean; ditutup: boolean; sisa: string; sudah: number };
type Konfirmasi = { aksi: "buka" | "tutup"; id: IdVote } | null;

const KOSTUM = VOTE_SESI[0];
const FOTO = VOTE_SESI[2];
const IDE = VOTE_SESI[3];
const KARAOKE = VOTE_SESI[1];
const PEMILIH = VOTE_KOSTUM.pemilih;

export function KendaliVote({ awal }: PropsLayar & { awal?: AwalVote }) {
  const toast = useToast();
  const [status, setStatus] = useState<Record<IdVote, Status>>({
    "kostum-terbaik": { dibuka: awal !== "ditutup", ditutup: awal === "ditutup", sisa: VOTE_KOSTUM.sisa, sudah: VOTE_KOSTUM.sudahMemilih },
    "foto-terbaik": { dibuka: false, ditutup: false, sisa: "", sudah: 0 },
  });
  const [konfirmasi, setKonfirmasi] = useState<Konfirmasi>(
    awal === "konfirmasi-buka" ? { aksi: "buka", id: "foto-terbaik" } : awal === "konfirmasi-tutup" ? { aksi: "tutup", id: "kostum-terbaik" } : null,
  );
  const [banner, setBanner] = useState<{ jenis: "ditutup" | "gagal"; id: IdVote } | null>(
    awal === "ditutup" ? { jenis: "ditutup", id: "kostum-terbaik" } : awal === "gagal" ? { jenis: "gagal", id: "kostum-terbaik" } : null,
  );
  const tutupSheet = useCallback(() => setKonfirmasi(null), []);
  const judul = (id: IdVote) => (id === "kostum-terbaik" ? KOSTUM.judul : FOTO.judul);

  const tutupVote = (id: IdVote) => {
    setStatus((v) => ({ ...v, [id]: { ...v[id], dibuka: false, ditutup: true } }));
    setBanner({ jenis: "ditutup", id });
  };

  const setuju = () => {
    if (!konfirmasi) return;
    const { aksi, id } = konfirmasi;
    if (aksi === "buka") {
      setStatus((v) => ({ ...v, [id]: { dibuka: true, ditutup: false, sisa: `${VOTE_TEKS_KENDALI.durasiFotoMenit}:00`, sudah: 0 } }));
      toast(`Vote ${judul(id)} dibuka`);
    } else {
      tutupVote(id);
    }
    setKonfirmasi(null);
  };

  const bukaHasil = (nama: string) => toast(`Hasil ${nama} siap dibuka MC di layar besar`, "info");

  const kartu = (id: IdVote) => {
    const v = status[id];
    const info = id === "kostum-terbaik" ? KOSTUM.keterangan : FOTO.keterangan;
    const judulVote = judul(id);
    if (v.dibuka) {
      return (
        <section key={id} className={s.kartu} aria-label={judulVote}>
          <div className={s.kepalaVote}>
            <h2 className={s.judulVote}>{judulVote}</h2>
            <Pil nada="primary" ikon="timer">Dibuka · sisa {v.sisa}</Pil>
          </div>
          <p className={s.teksRedup}>{info}</p>
          <p className={s.jumlahPilih}>{v.sudah} dari {PEMILIH} sudah memilih</p>
          <Bilah persen={(v.sudah / PEMILIH) * 100} label={`Pemilih ${judulVote}`} />
          <Tombol varian="secondary" penuh onClick={() => setKonfirmasi({ aksi: "tutup", id })}>Tutup vote</Tombol>
        </section>
      );
    }
    if (v.ditutup) {
      const hasilKostum = id === "kostum-terbaik";
      return (
        <section key={id} className={s.kartu} aria-label={judulVote}>
          <div className={s.kepalaVote}>
            <h2 className={s.judulVote}>{judulVote}</h2>
            <Pil nada="sukses" ikon="check-circle">Ditutup</Pil>
          </div>
          <p className={s.teksRedup}>{info} · {v.sudah} dari {PEMILIH} memilih</p>
          {hasilKostum ? (
            <TombolTautan penuh href={app(`${RP.tvVote}/hasil`)}>Buka hasil di layar besar</TombolTautan>
          ) : (
            <Tombol penuh onClick={() => bukaHasil(judulVote)}>Buka hasil di layar besar</Tombol>
          )}
        </section>
      );
    }
    return (
      <section key={id} className={s.kartu} aria-label={judulVote}>
        <div className={s.kepalaVote}>
          <h2 className={s.judulVote}>{judulVote}</h2>
          <Pil nada="netral" ikon="clock">Belum dibuka</Pil>
        </div>
        <p className={s.teksRedup}>{info}</p>
        <Tombol penuh onClick={() => setKonfirmasi({ aksi: "buka", id })}>Buka vote</Tombol>
      </section>
    );
  };

  const k = konfirmasi;
  const vk = k ? status[k.id] : null;

  return (
    <div className={s.layar}>
      <TopBar judul="Kendali vote" kembaliKe={app(RP.gameMisi)} />
      <div className={s.isi}>
        {banner?.jenis === "ditutup" ? (
          <BannerLokal jenis="sukses">Vote {judul(banner.id)} ditutup. Hasil siap dibuka MC.</BannerLokal>
        ) : banner?.jenis === "gagal" ? (
          <BannerLokal jenis="galat" aksi={<button type="button" className={s.bannerAksi} onClick={() => tutupVote(banner.id)}>{VOTE_GAGAL.tutup.tombol}</button>}>
            {VOTE_GAGAL.tutup.teks}
          </BannerLokal>
        ) : null}

        {kartu("kostum-terbaik")}
        {kartu("foto-terbaik")}

        <section className={s.kartu} aria-label={IDE.judul}>
          <div className={s.kepalaVote}>
            <h2 className={s.judulVote}>{IDE.judul}</h2>
            <Pil nada="sukses" ikon="check-circle">{IDE.statusPanitia}</Pil>
          </div>
          <p className={s.teksRedup}>{IDE.keterangan}</p>
          <Tombol varian="secondary" penuh onClick={() => bukaHasil(IDE.judul)}>Buka hasil di layar besar</Tombol>
        </section>

        <section className={s.kartu} aria-label={KARAOKE.judul}>
          <div className={s.kepalaVote}>
            <h2 className={s.judulVote}>{KARAOKE.judul}</h2>
            <Pil nada="netral" ikon="clock">{KARAOKE.statusPanitia}</Pil>
          </div>
          <p className={s.teksRedup}>{KARAOKE.keterangan}</p>
          <TombolTautan varian="quiet" className={s.aksiKiri} href={app(RP.kendaliKaraoke)}>Buka kendali Karaoke</TombolTautan>
        </section>

        <p className={s.catatan}>{VOTE_TEKS_KENDALI.catatan}</p>
      </div>

      <SheetKonfirmasi
        terbuka={k !== null}
        onTutup={tutupSheet}
        judul={k ? `${k.aksi === "buka" ? "Buka" : "Tutup"} vote ${judul(k.id)}?` : ""}
        aksi={
          <>
            <Tombol varian={k?.aksi === "tutup" ? "danger" : "primary"} penuh onClick={setuju}>{k?.aksi === "tutup" ? "Tutup vote" : "Buka vote"}</Tombol>
            <Tombol varian="secondary" penuh onClick={tutupSheet}>Batal</Tombol>
          </>
        }
      >
        <p className={s.sheetIsi}>
          {k?.aksi === "buka"
            ? `Semua peserta bisa memilih selama ${VOTE_TEKS_KENDALI.durasiFotoMenit} menit. Kartu Vote muncul di Beranda dan Agenda.`
            : `Sudah ${vk?.sudah ?? 0} dari ${PEMILIH} peserta memilih. Sesudah ditutup, pilihan tidak bisa dikirim atau diubah.`}
        </p>
      </SheetKonfirmasi>
    </div>
  );
}

export const KendaliVoteKonfirmasiBuka = (p: PropsLayar) => <KendaliVote {...p} awal="konfirmasi-buka" />;
export const KendaliVoteKonfirmasiTutup = (p: PropsLayar) => <KendaliVote {...p} awal="konfirmasi-tutup" />;
export const KendaliVoteDitutup = (p: PropsLayar) => <KendaliVote {...p} awal="ditutup" />;
export const KendaliVoteGagal = (p: PropsLayar) => <KendaliVote {...p} awal="gagal" />;
