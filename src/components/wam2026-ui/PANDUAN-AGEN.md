# Panduan agen layar wam2026-ui

Aplikasi WAM 2026 klik-tembus dari desain FigCraft, data dummy. Sejak 19 Des 2026 (keputusan pemilik) tampil di `/wam2026`
(admin `/wam2026/admin`, daftar layar `/wam2026/daftar-layar`), ditulis ulang di `next.config.ts` ke folder
`src/app/dev-preview/wam2026-ui`. Di produksi bergerbang seperti aplikasi asli (`gerbang.ts`). Alur masuk contoh di
`contoh-masuk`, karena `/wam2026/masuk` adalah login asli. Tautan selalu lewat `app()`/`admin()` dari `layar/rute.ts`.
Aplikasi asli `/wam/acara` (components/main-wam) **tidak** disentuh.

## Aturan utama

1. **Tiap agen hanya menyentuh folder areanya sendiri**: `src/components/wam2026-ui/layar/<area>/`.
   Termasuk `registri.ts` di folder itu. Berkas fondasi (`theme/`, `ui/`, `shell/`, `data/`, `layar/index.ts`,
   `layar/tipe.ts`, `layar/rute.ts`, `src/app/dev-preview/wam2026-ui/`) tidak diubah. Butuh komponen, data, atau
   rute baru: buat versi lokal di folder area, lalu tulis usulannya di laporan.
2. Desain sumber hanya FigCraft `wam-2026-ui-baru` (salinan `C:\Users\asus\Documents\ArtCraft\Agents\FigCraft\app-fondasi\desain.figcraft`).
   Halaman 00 sampai 04 = acuan. **Jangan buka halaman 35, 36, 37.** Tidak ada fitur di luar desain. Nilai DRAF ditulis apa adanya.
3. Data hanya dari `data/`. Tidak ada nama asli, tidak ada fetch, tidak ada DB, tidak ada migrasi.
4. Teks bahasa Indonesia persis desain. Tanpa em dash, en dash, tanda seru, elipsis, emoji. Tanpa teks terpotong
   (tidak ada `line-clamp`, `text-overflow: ellipsis`); bungkus atau kecilkan.
5. A11y: target 44 px, kontras 4,5:1, fokus terlihat (tema sudah memberi `:focus-visible`), label ARIA untuk tombol ikon,
   `prefers-reduced-motion` (token durasi jadi 0 otomatis).
6. Tidak ada dev server, `next build`, push, atau rilis. Uji: `npx tsc --noEmit` (saring foldermu) dan vitest foldermu, sekali.

## Struktur

```
src/components/wam2026-ui/
  theme/      tema.module.css (token --w-*, gaya teks), Tema.tsx (pembungkus, `teks`, `GERAK`)
  ui/         komponen dasar (index.ts), icons.ts (ikon desain), ui.module.css
  shell/      AppShell (bingkai HP + tab bar), AdminShell (menu samping), Demo (peran dan hari), PanelDemo, Indeks
  data/       data dummy + pemilih keadaan (index.ts, README.md berisi angka kunci)
  layar/
    tipe.ts   EntriLayar, EntriAdmin, PropsLayar
    rute.ts   RUTE dan helper app(), admin()
    index.ts  gabungan registri (milik fondasi)
    peserta-inti/  masuk, Beranda, Agenda, Detail sesi, ceklis, Kondisi Batu, Peta
    momen/         Momen, Mozaik, Wrapped, jejak karbon peserta
    saya/          Saya, Pengaturan, Kelompok, Misi, Award Night, Klasemen, notifikasi, bantuan
    game/          Guess the Spot, Karaoke, Vote, Night Bingo, Wahana, Kuis
    peran/         Panitia, Intern, BOD, Fotografer (HP dan tablet)
    admin/         admin isi acara (34), admin game (34b)
src/app/dev-preview/wam2026-ui/
  page.tsx                  indeks layar per peran
  app/layout.tsx            shell HP (tetap terpasang)
  app/[[...layar]]/page.tsx semua layar HP lewat registri
  admin/layout.tsx          shell admin
  admin/[[...layar]]/page.tsx
public/dev/wam2026-ui/      foto dari desain (JPG terkompresi), URL /dev/wam2026-ui/<nama>.jpg; subfolder masuk/, wrapped/
```

## Mendaftarkan layar

1. Buat komponen di folder areamu, satu berkas per layar: `NamaLayar.tsx` (PascalCase), CSS `nama-layar.module.css`.
   Komponen menerima `PropsLayar` (`{ param }`) dan memakai `"use client"` bila butuh state atau `useDemo()`.
2. Tambah entri di `layar/<area>/registri.ts`:

```ts
{ pola: "agenda/:id", judul: "Detail sesi · mendatang", peran: ["peserta"], tab: null,
  komponen: DetailSesi, frame: "9299", contoh: "agenda/h2-pemaparan", keadaan: "hari-2" }
```

- `pola`: pakai path dari `layar/rute.ts` (`RUTE.sesi(":id")` = `agenda/:id`). Beranda = `""`.
- `peran`: pola sama boleh dipakai area lain untuk peran lain (mis. Beranda Panitia: `pola: ""`, `peran: ["panitia"]`).
- `tab`: tab yang menyala, atau `null` untuk layar detail (tab bar disembunyikan, pakai `TopBar`).
- `frame`: id frame desain. `contoh` wajib bila pola berparam. `keadaan`: hari yang dibuka dari indeks.
- Indeks dan navigasi otomatis membaca registri. Tidak perlu mengubah berkas lain.

Admin: entri `EntriAdmin` di `layar/admin/registri.ts`, isi `menu: { grup: "UNTUK PESERTA", label: "Kelompok" }` agar
cocok dengan menu samping desain (19701). Label menu yang sama dengan desain menggantikan item bawaannya.
Bungkus isi dengan `HalamanAdmin` (remah, judul, keterangan) dari `shell`.

## Memakai fondasi

Lihat contoh lengkap: `layar/peserta-inti/Beranda.tsx` (frame 613).

```tsx
"use client";
import { useDemo } from "../../shell/Demo";          // peran, keadaan, hari, nomorHari, jam
import { SESI, statusSesi, RANI_ANGKA } from "../../data";
import { teks } from "../../theme/Tema";              // teks.heading1, teks.bodyS, teks.kicker, teks.numeralL
import { Kartu, Tombol, ChipStatus, Sheet, TopBar, Ikon, useToast } from "../../ui";
import { RUTE, app } from "../rute";                  // <Link href={app(RUTE.misi)}>
```

- Status apa pun (sesi berlangsung, berikutnya, selesai, hari ini) diambil dari `data/keadaan.ts`, jangan dihitung di layar.
- Warna dan ukuran lewat token `var(--w-*)` (nama = variabel desain: `--w-text-2`, `--w-primary-container`,
  `--w-radius-card`, `--w-space-16`, `--w-durasi-sedang`). Teks merah kecil di atas putih pakai `--w-primary-teks`.
- Komponen: `Tombol` (primary, secondary, quiet, danger, `disabled` = Nonaktif, `memuat`), `TombolTautan`, `IkonTombol`,
  `Chip` (netral, primary, sukses, peringatan, bahaya; `onClick` memberi area ketuk 44), `ChipStatus`, `ChipJenis`, `Badge`,
  `Switch`, `Input` (label, galat, bantuan, multibaris), `TabSegmen`, `LencanaKelompok`, `Avatar`, `Progres`, `Kartu`,
  `BarisDaftar`, `Banner` (offline, galat, info, kunci), `KeadaanKosong` (ikon di lingkaran krem), `KeadaanGalat`,
  `Skeleton`, `SkeletonKartu`, `Sheet` (biasa, konfirmasi, formulir), `useToast()`, `TopBar`, `HeaderLabel`, `TabBar`.
  `KeadaanKosong` menerima `ukuranIkon`, `Avatar` menerima `className`. Rute tab bar per peran ada di `shell/AppShell.tsx`
  (`TAB_PERAN`, mis. Agenda dan Saya intern).
- Sheet dan toast tampil di dalam bingkai ponsel. Skeleton per bagian, bukan satu layar penuh.
- Navigasi selalu `next/link` atau `router.push`, tanpa muat ulang. Kembali: `TopBar` (pakai `kembaliKe` bila jelas).
- Ikon: `<Ikon nama="bell" />`, nama dari `ui/icons.ts` (Phosphor Regular, diekspor dari desain). Ikon yang belum ada:
  buat `ikon-lokal.ts` di folder areamu dengan path SVG yang diekspor dari desain, dan sebutkan di laporan.
- Foto: `<img src="/dev/wam2026-ui/x.jpg" width height alt>`; selalu beri ukuran atau `aspect-ratio`.
  Gambar selalu lewat path `public/`, jangan `new URL(..., import.meta.url)` atau data URI besar di kode.
- Teks khusus pembaca layar: `teks.srOnly`. Gerak pegas: `var(--w-ease-pegas)`.

## Membaca desain dengan figcraft-cli

MCP FigCraft mati; jangan dipanggil. Bekerja pada salinan, jangan pada berkas asli, dan jangan Save dari aplikasi.

```
cd C:\Users\asus\Documents\ArtCraft\Agents\FigCraft\app-fondasi
type teks\08.txt                                   rem teks per frame (y x ukuran teks), sudah diekstrak per halaman
python spec.py <idHalaman> <idFrame> 9             rem pohon properti: ukuran, auto layout, warna+token, font
python ekspor.py desain.figcraft png <id1,id2> 1   rem PNG ke png\<id>.png, lalu baca
```

Id halaman: 00b=52752, 01=2, 02=3, 03=18300, 04=13412, 05=6534, 06=4, 07=6535, 08=8044, 09=8045, 10=8046,
11=2537, 12=86408, 13=13411, 14=44939, 15=34957, 16=37132, 18=19680, 19=23110, 20=73671, 21=75023, 21b=108747,
22=76280, 23=77678, 24=79111, 25=15352, 26=15353, 27=11210, 28=42589, 29=47464, 30=11211, 31=82667, 32=84615,
33=55871, 34=59667, 34b=91820. Id frame ada di baris `== [id]` berkas `teks\<halaman>.txt`.
Perintah mentah: `"C:/Program Files/ArtCraft/FigCraft/figcraft-cli.exe" run --in desain.figcraft langkah.json`.

## Uji

- Data: `data/*.test.ts` (node). Layar: `NamaLayar.dom.test.tsx` (jsdom) bila ada logika; mock `next/navigation`
  seperti `shell/shell.dom.test.tsx`.
- `npx vitest run src/components/wam2026-ui/layar/<area>` dan `npx tsc --noEmit -p . | grep wam2026-ui`, sekali.

## Laporan agen layar

Daftar layar (pola, frame), hasil uji, bagian desain yang tidak bisa dibuat atau dilewati, dan usulan perubahan fondasi.
