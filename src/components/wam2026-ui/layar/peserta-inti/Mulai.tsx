"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { teks } from "../../theme/Tema";
import { Ikon, Sheet, TabSegmen, Tombol, type IconName } from "../../ui";
import type { PropsLayar } from "../tipe";
import { RUTE, app } from "../rute";
import { PANGGILAN_RANI, RUTE_MASUK } from "./masuk-alur";
import s from "./masuk-mulai.module.css";

/*
 * Mulai (halaman 05): 6777 izin notifikasi (Android), 6847 dan 6965 cara pasang di layar utama
 * (sheet di atas layar izin notifikasi versi iPhone), 6812 izin kamera.
 * Izinkan dan Nanti hanya melanjutkan alur demo; tidak ada izin peramban yang diminta.
 */

type Perangkat = "iphone" | "android" | "laptop";
type Langkah = { judul: string; isi: string };

const PERANGKAT: { nilai: Perangkat; label: string }[] = [
  { nilai: "iphone", label: "iPhone" },
  { nilai: "android", label: "Android" },
  { nilai: "laptop", label: "Laptop" },
];

/** Peramban per perangkat dan langkahnya. `null` = langkah belum ada di desain. Laptop belum punya pilihan peramban. */
const PANDUAN: Record<Perangkat, { peramban: string; langkah: Langkah[] | null }[]> = {
  iphone: [
    {
      peramban: "Safari",
      langkah: [
        { judul: "Buka WAM di Safari, ketuk •••", isi: "Tombol ••• ada di samping alamat. Kalau tata letak Tab-mu Bawah atau Atas, langsung ketuk tombol Bagikan (kotak dengan panah ke atas)." },
        { judul: "Ketuk Bagikan", isi: "Daftar pilihan berbagi akan terbuka (Share)." },
        { judul: "Ketuk Tambah ke Layar Utama", isi: "Gulir daftarnya ke bawah (Add to Home Screen). Tidak ada? Di paling bawah ketuk Edit Tindakan, lalu tambahkan Tambah ke Layar Utama." },
        { judul: "Nyalakan Buka sebagai App Web, ketuk Tambah", isi: "Sakelar Buka sebagai App Web (Open as Web App) harus menyala, lalu ketuk Tambah (Add). Ikon WAM muncul di Layar Utama." },
      ],
    },
    { peramban: "Chrome", langkah: null },
  ],
  android: [
    {
      peramban: "Chrome",
      langkah: [
        { judul: "Buka WAM di Chrome, ketuk ⋮", isi: "Tombol Lainnya (⋮) ada di sebelah kanan kolom alamat." },
        { judul: "Ketuk Instal dan buat pintasan", isi: "Pilih Instal dan buat pintasan (Install and create shortcut). Tidak ada? Perbarui Chrome dulu di Play Store." },
        { judul: "Ketuk Instal", isi: "Ikuti petunjuk di layar. WAM muncul di layar utama dan di daftar aplikasi." },
      ],
    },
    { peramban: "Samsung Internet", langkah: null },
  ],
  laptop: [],
};

const KABAR: { ikon: IconName; label: string }[] = [
  { ikon: "calendar-blank", label: "Jadwal berubah" },
  { ikon: "user-focus", label: "Absen dibuka" },
  { ikon: "train", label: "Panggilan kumpul" },
];

function Baris({ ikon, label }: { ikon: IconName; label: string }) {
  return (
    <li className={s.baris}>
      <span className={s.tile} aria-hidden><Ikon nama={ikon} /></span>
      <span className={teks.title}>{label}</span>
    </li>
  );
}

function AksiIzin({ lanjut }: { lanjut: string }) {
  const router = useRouter();
  return (
    <div className={s.aksi}>
      <Tombol penuh className={s.tombol} onClick={() => router.push(app(lanjut))}>Izinkan</Tombol>
      <Tombol varian="quiet" penuh className={s.tombol} onClick={() => router.push(app(lanjut))}>Nanti</Tombol>
    </div>
  );
}

/** Layar izin notifikasi. `iphone` menampilkan kartu Tips iPhone; `panduan` membuka sheet cara pasang sejak awal. */
export function MulaiNotifikasi({ iphone = false, panduan }: PropsLayar & { iphone?: boolean; panduan?: Perangkat }) {
  const [sheet, setSheet] = useState<Perangkat | null>(panduan ?? null);
  return (
    <div className={s.layar}>
      <p className={`${teks.kicker} ${s.eyebrow}`}>Selamat datang, {PANGGILAN_RANI}</p>
      <h1 className={s.judul}>Jangan ketinggalan kabar</h1>
      <div className={s.contoh} role="img" aria-label="Contoh notifikasi WAM: Jadwal berubah. Sesi kelompok mundur ke 14.30.">
        <span className={s.tileWam} aria-hidden>WAM</span>
        <span className={s.contohTeks} aria-hidden>
          <span className={teks.title}>Jadwal berubah</span>
          <span className={`${teks.bodyS} ${s.redup}`}>Sesi kelompok mundur ke 14.30.</span>
        </span>
      </div>
      {iphone ? (
        <div className={s.tips}>
          <p className={s.tipsTeks}>Di iPhone, pasang WAM ke layar utama dulu supaya notifikasi bisa masuk.</p>
          <button type="button" className={s.tautan} onClick={() => setSheet("iphone")} aria-haspopup="dialog">Lihat caranya</button>
        </div>
      ) : null}
      <ul className={s.daftar}>
        {KABAR.map((k) => <Baris key={k.label} {...k} />)}
      </ul>
      <div className={s.spasi} />
      <AksiIzin lanjut={RUTE_MASUK.mulaiKamera} />
      <div className={s.sheetPanduan}>
        <Sheet terbuka={sheet !== null} onTutup={() => setSheet(null)} judul="Pasang WAM ke layar utama" varian="formulir">
          {sheet ? <IsiPanduan awal={sheet} /> : null}
        </Sheet>
      </div>
    </div>
  );
}

function IsiPanduan({ awal }: { awal: Perangkat }) {
  const [perangkat, setPerangkat] = useState<Perangkat>(awal);
  const [pilihan, setPilihan] = useState(0);
  const daftar = PANDUAN[perangkat];
  const aktif = daftar[pilihan] ?? null;
  return (
    <>
      <TabSegmen label="Perangkat" pilihan={PERANGKAT} nilai={perangkat} onPilih={(p) => { setPerangkat(p); setPilihan(0); }} />
      {daftar.length > 0 ? (
        <div className={s.peramban} role="group" aria-label="Peramban">
          {daftar.map((d, i) => (
            <button key={d.peramban} type="button" className={s.chip} aria-pressed={i === pilihan} onClick={() => setPilihan(i)}>
              {d.peramban}
            </button>
          ))}
        </div>
      ) : null}
      {aktif?.langkah ? (
        <ol className={s.langkah}>
          {aktif.langkah.map((l, i) => (
            <li key={l.judul} className={s.langkahBaris}>
              <span className={s.nomor} aria-hidden>{i + 1}</span>
              <span className={s.langkahTeks}>
                <span className={teks.title}>{l.judul}</span>
                <span className={`${teks.bodyS} ${s.redup}`}>{l.isi}</span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className={`${teks.bodyS} ${s.belumAda}`}>Langkah untuk pilihan ini belum ada di desain.</p>
      )}
      <p className={`${teks.bodyS} ${s.redup}`}>Lalu buka WAM dari ikonnya, masuk, dan izinkan notifikasi.</p>
    </>
  );
}

/** Izin kamera (6812), langkah terakhir sebelum Beranda. */
export function MulaiKamera(_: PropsLayar) {
  return (
    <div className={s.layar}>
      <h1 className={s.judul}>Izinkan kamera</h1>
      <div className={s.tips}>
        <p className={s.tipsTeks}>WAM butuh kamera untuk dua hal ini. Kamu bisa mengubahnya kapan saja di pengaturan HP.</p>
      </div>
      <ul className={s.daftar}>
        <Baris ikon="camera" label="Foto untuk Momen" />
        <Baris ikon="lock-simple" label="Menyala hanya saat kamu buka" />
      </ul>
      <div className={s.spasi} />
      <AksiIzin lanjut={RUTE.beranda} />
    </div>
  );
}
