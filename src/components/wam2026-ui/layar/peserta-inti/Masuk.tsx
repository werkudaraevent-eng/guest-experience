"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Banner, Input, Tombol } from "../../ui";
import type { PropsLayar } from "../tipe";
import { app } from "../rute";
import { EMAIL_CONTOH, JEDA_MEMUAT, PASSWORD_TIRUAN, RUTE_MASUK, akunDemo, ruteMulai, sedangLuring } from "./masuk-alur";
import s from "./masuk.module.css";

/* Gambar header (halaman 05, frame 6536): KV/Pintu (node 11195) dan KV/Wordmark maroon (node 34245), WebP skala 2. */
const GAMBAR_PINTU = "/dev/wam2026-ui/masuk/pintu.webp";
const GAMBAR_WORDMARK = "/dev/wam2026-ui/masuk/wordmark.webp";

/*
 * Masuk (halaman 05): 6536 kosong, 87401 password awal, 6640 memuat, 6614 tanpa internet,
 * 6588 terlalu banyak percobaan, 6562 galat. Tidak ada autentikasi nyata; isian tidak dikirim ke mana pun.
 */

export type TampilMasuk = "kosong" | "password-awal" | "memuat" | "offline" | "terkunci" | "galat";
type Status = "isi" | "memuat" | "offline" | "terkunci" | "galat";

const PESAN_OFFLINE = "Tidak ada internet. Periksa sambungan lalu coba lagi.";
const PESAN_TERKUNCI = "Terlalu banyak percobaan. Coba lagi pukul 05.00.";
const PESAN_GALAT = "Email atau password salah. Periksa lalu coba lagi.";
const BATAS_PERCOBAAN = 5;

export function Masuk({ tampil = "kosong" }: PropsLayar & { tampil?: TampilMasuk }) {
  const router = useRouter();
  const terisi = tampil !== "kosong";
  const [email, setEmail] = useState(terisi ? EMAIL_CONTOH : "");
  const [password, setPassword] = useState(terisi ? PASSWORD_TIRUAN : "");
  const [status, setStatus] = useState<Status>(tampil === "kosong" || tampil === "password-awal" ? "isi" : tampil);
  const gagal = useRef(0);
  const pewaktu = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(pewaktu.current), []);
  useEffect(() => {
    const pulih = () => setStatus((st) => (st === "offline" ? "isi" : st));
    window.addEventListener("online", pulih);
    return () => window.removeEventListener("online", pulih);
  }, []);

  const lengkap = email.trim() !== "" && password !== "";
  const bisaMasuk = lengkap && (status === "isi" || status === "galat");

  function kirim(e: FormEvent) {
    e.preventDefault();
    if (!bisaMasuk) return;
    if (sedangLuring()) { setStatus("offline"); return; }
    setStatus("memuat");
    pewaktu.current = window.setTimeout(() => {
      if (akunDemo(email)) {
        router.push(app(tampil === "password-awal" ? RUTE_MASUK.passwordBaru : ruteMulai()));
        return;
      }
      gagal.current += 1;
      setStatus(gagal.current >= BATAS_PERCOBAAN ? "terkunci" : "galat");
    }, JEDA_MEMUAT);
  }

  function ubah(set: (v: string) => void) {
    return (v: string) => {
      set(v);
      if (status === "galat") setStatus("isi");
    };
  }

  return (
    <div className={s.layar}>
      <header className={s.hero}>
        <h1 className={s.judul}>
          <span>Selamat datang di</span>
          <img className={s.wordmark} src={GAMBAR_WORDMARK} width={256} height={80} alt="Werkudara Annual Meeting 2026, Shaping Tomorrow" fetchPriority="high" />
        </h1>
        <img className={s.pintu} src={GAMBAR_PINTU} width={240} height={195} alt="" aria-hidden />
      </header>

      <form className={s.formulir} onSubmit={kirim} noValidate aria-label="Masuk ke WAM">
        {status === "offline" ? <Banner jenis="offline">{PESAN_OFFLINE}</Banner> : null}
        {status === "terkunci" ? <Banner jenis="kunci">{PESAN_TERKUNCI}</Banner> : null}
        <Input
          label="Email atau nama panggilan"
          value={email}
          onChange={(e) => ubah(setEmail)(e.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
        />
        <Input
          label="Password"
          type="password"
          value={password}
          onChange={(e) => ubah(setPassword)(e.target.value)}
          autoComplete="current-password"
          galat={status === "galat" ? PESAN_GALAT : undefined}
        />
        <div className={s.slotTombol}>
          <Tombol type="submit" className={s.tombol} penuh={status !== "memuat"} memuat={status === "memuat"} disabled={!bisaMasuk}>
            Masuk
          </Tombol>
        </div>
        <Link href={app(RUTE_MASUK.lupa)} className={s.lupa}>Lupa password</Link>
      </form>
    </div>
  );
}
