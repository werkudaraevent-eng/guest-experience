"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { teks } from "../../theme/Tema";
import { Banner, Ikon, IkonTombol, Input, Tombol, TombolTautan } from "../../ui";
import type { PropsLayar } from "../tipe";
import { app } from "../rute";
import { JEDA_MEMUAT, RUTE_MASUK, identitasSah, sedangLuring } from "./masuk-alur";
import s from "./masuk-lupa.module.css";

/*
 * Lupa password (halaman 05, alur sama dengan Pra WAM): 87428 kosong, 87449 terisi, 87470 mengirim,
 * 87492 galat isian, 87522 terkirim, 87550 hubungi admin WAM. Permintaan tidak dikirim ke mana pun.
 */

export type TampilLupa = "isi" | "terkirim" | "hubungi-admin";
type Status = "isi" | "galat" | "mengirim" | "terkirim";

const BATAS_CATATAN = 300;
const PETUNJUK = "Belum bisa masuk setelah beberapa waktu? Hubungi admin WAM langsung.";
const LANGKAH_TERKIRIM = [
  "Admin mengatur ulang password-mu ke password awal.",
  "Masuk dengan email kantor atau nama panggilan, dan password awal.",
  "Buat password baru saat diminta.",
];

export function LupaPassword({ tampil = "isi" }: PropsLayar & { tampil?: TampilLupa }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [catatan, setCatatan] = useState("");
  const [status, setStatus] = useState<Status>(tampil === "terkirim" ? "terkirim" : "isi");
  const pewaktu = useRef<number | undefined>(undefined);
  const refEmail = useRef<HTMLDivElement>(null);
  useEffect(() => () => window.clearTimeout(pewaktu.current), []);

  if (tampil === "hubungi-admin") return <HubungiAdmin />;
  if (status === "terkirim") return <Terkirim />;

  function kirim(e: FormEvent) {
    e.preventDefault();
    if (status === "mengirim" || email.trim() === "") return;
    if (!identitasSah(email)) {
      setStatus("galat");
      refEmail.current?.querySelector("input")?.focus();
      return;
    }
    setStatus("mengirim");
    pewaktu.current = window.setTimeout(() => {
      if (sedangLuring()) router.push(app(RUTE_MASUK.lupaHubungiAdmin));
      else setStatus("terkirim");
    }, JEDA_MEMUAT);
  }

  const galat = status === "galat";
  return (
    <form className={s.layar} onSubmit={kirim} noValidate>
      <div className={s.bilah}>
        <IkonTombol ikon="caret-left" label="Kembali ke halaman masuk" href={app(RUTE_MASUK.masuk)} />
        <h1 className={s.judul}>Lupa password</h1>
      </div>
      <p className={`${teks.bodyM} ${s.redup}`}>
        Admin akan mengatur ulang password-mu ke password awal. Setelah itu masuk dengan password awal lalu buat password baru.
      </p>
      {galat ? <Banner jenis="galat">Periksa kembali isian formulir.</Banner> : null}
      <div ref={refEmail}>
        <Input
          label="Email kantor atau nama panggilan"
          placeholder="nama@werkudara.com atau dewi"
          value={email}
          onChange={(e) => { setEmail(e.target.value); if (galat) setStatus("isi"); }}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          galat={galat ? "Isi email kantor atau nama panggilan yang valid." : undefined}
        />
      </div>
      <div className={s.catatan}>
        <Input
          label="Catatan untuk admin (opsional)"
          multibaris
          placeholder="Misalnya: sudah coba beberapa kali dan lupa password baru"
          value={catatan}
          maxLength={BATAS_CATATAN}
          onChange={(e) => setCatatan(e.target.value.slice(0, BATAS_CATATAN))}
          style={{ minHeight: 104 }}
        />
        <p className={`${teks.bodyS} ${s.redup}`} aria-live="polite">{catatan.length}/{BATAS_CATATAN} karakter</p>
      </div>
      <Tombol type="submit" penuh className={s.tombol} memuat={status === "mengirim"} disabled={email.trim() === ""}>
        {status === "mengirim" ? "Mengirim" : "Minta reset ke admin"}
      </Tombol>
      <TombolTautan varian="quiet" penuh href={app(RUTE_MASUK.masuk)}>Kembali ke halaman masuk</TombolTautan>
    </form>
  );
}

function Terkirim() {
  return (
    <div className={s.layar}>
      <div className={s.kepalaHasil} role="status">
        <Ikon nama="check-circle" ukuran={48} className={s.ikonSukses} />
        <h1 className={teks.heading1}>Permintaan terkirim ke admin WAM</h1>
        <p className={`${teks.bodyM} ${s.redup}`}>
          Permintaan tercatat. Bila email ini terdaftar, admin WAM akan mengatur ulang password-mu ke password awal.
        </p>
      </div>
      <ol className={s.kartuLangkah}>
        {LANGKAH_TERKIRIM.map((l, i) => (
          <li key={l} className={s.langkah}>
            <span className={s.nomor} aria-hidden>{i + 1}</span>
            <span className={teks.title}>{l}</span>
          </li>
        ))}
      </ol>
      <p className={`${teks.bodyS} ${s.redup}`}>{PETUNJUK}</p>
      <TombolTautan penuh href={app(RUTE_MASUK.masuk)}>Kembali ke halaman masuk</TombolTautan>
    </div>
  );
}

function HubungiAdmin() {
  return (
    <div className={s.layar}>
      <div className={s.kepalaHasil} role="alert">
        <Ikon nama="warning-circle" ukuran={48} className={s.ikonPeringatan} />
        <h1 className={teks.heading1}>Hubungi admin WAM</h1>
        <p className={`${teks.bodyM} ${s.redup}`}>
          Permintaan belum dapat dicatat otomatis. Hubungi admin WAM langsung untuk mengatur ulang password-mu.
        </p>
      </div>
      <p className={`${teks.bodyS} ${s.redup}`}>{PETUNJUK}</p>
      <TombolTautan penuh href={app(RUTE_MASUK.masuk)}>Kembali ke halaman masuk</TombolTautan>
    </div>
  );
}
