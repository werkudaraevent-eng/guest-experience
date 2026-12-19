"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { teks } from "../../theme/Tema";
import { Ikon, Input, Tombol } from "../../ui";
import type { PropsLayar } from "../tipe";
import { app } from "../rute";
import { JEDA_MEMUAT, ruteMulai } from "./masuk-alur";
import s from "./masuk-lupa.module.css";

/*
 * Buat password baru (halaman 05, wajib sesudah masuk dengan password awal): 87559 kosong,
 * 87582 belum sesuai, 87609 siap. Password tidak disimpan atau dikirim; hanya dicek di klien.
 */

const ATURAN = [
  { label: "Minimal 8 karakter", cek: (v: string) => v.length >= 8 },
  { label: "Ada angka atau simbol", cek: (v: string) => /[^A-Za-z]/.test(v) },
];

export function PasswordBaru(_: PropsLayar) {
  const router = useRouter();
  const [baru, setBaru] = useState("");
  const [ulang, setUlang] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);
  const pewaktu = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(pewaktu.current), []);

  const aturanLolos = ATURAN.every((a) => a.cek(baru));
  const belumSama = ulang !== "" && ulang !== baru;
  const siap = aturanLolos && ulang === baru;

  function simpan(e: FormEvent) {
    e.preventDefault();
    if (!siap || menyimpan) return;
    setMenyimpan(true);
    pewaktu.current = window.setTimeout(() => router.push(app(ruteMulai())), JEDA_MEMUAT);
  }

  return (
    <form className={s.layar} onSubmit={simpan} noValidate>
      <h1 className={s.judul}>Buat password baru</h1>
      <p className={`${teks.bodyM} ${s.redup}`}>
        Kamu masuk dengan password awal. Ganti dengan password milikmu supaya akunmu aman.
      </p>
      <Input
        label="Password baru"
        type="password"
        placeholder="Masukkan password baru"
        value={baru}
        onChange={(e) => setBaru(e.target.value)}
        autoComplete="new-password"
      />
      <ul className={s.aturan} aria-label="Syarat password">
        {ATURAN.map((a) => {
          const kosong = baru === "";
          const lolos = a.cek(baru);
          const kelas = kosong ? s.ikonRedup : lolos ? s.ikonSukses : s.ikonPeringatan;
          return (
            <li key={a.label} className={s.aturanBaris}>
              <Ikon nama={!kosong && !lolos ? "warning-circle" : "check-circle"} className={kelas} label={kosong ? "Belum diisi" : lolos ? "Terpenuhi" : "Belum terpenuhi"} />
              <span className={teks.bodyM}>{a.label}</span>
            </li>
          );
        })}
      </ul>
      <Input
        label="Ulangi password baru"
        type="password"
        placeholder="Ulangi password baru"
        value={ulang}
        onChange={(e) => setUlang(e.target.value)}
        autoComplete="new-password"
        galat={belumSama ? "Belum sama dengan password baru." : undefined}
      />
      <Tombol type="submit" penuh className={s.tombol} memuat={menyimpan} disabled={!siap}>Simpan dan masuk</Tombol>
    </form>
  );
}
