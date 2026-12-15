# Peta sekitar hotel

Keputusan produk: `KONTRAK.md` nomor 47. Dokumen ini memuat sumber data, cara membangun ulang dasar peta, atribusi, daftar
verifikasi panitia sebelum acara, dan nilai warna.

## Isi singkat

- Peta interaktif dikunci radius 3 km (konstanta `RADIUS_M`) dari titik pusat acara, bawaan Klub Bunga Theme Park Hotel
  (-7,885671 / 112,5213524). Titik pusat bisa diganti panitia (Admin WAM → Peta sekitar hotel), karena hotel belum final di deck.
- Peserta membukanya dari kartu "Sekitar hotel · 3 km" di Beranda, baris "Peta sekitar hotel" di Saya, atau "Lihat di peta" di
  baris lokasi Detail sesi. Alamat `/wam2026/peta`, `/wam2026/peta/saya`, `?tempat=<id|hotel>`. Saklar modul `peta` (bawaan hidup).
- Peta digambar sendiri sebagai SVG dari data OpenStreetMap statis. Pin dan detail tempat dari data Google Maps yang dikumpulkan
  manual. Tombol Arah membuka Google Maps lewat tautan resmi tanpa kunci.

## Sumber data

| Bagian | Sumber | Berkas di repo | Diambil |
| --- | --- | --- | --- |
| Dasar peta (jalan, taman, air, bangunan, nama jalan) | OpenStreetMap lewat Overpass | `public/wam/peta/dasar-osm.json` (85 KB, 34 KB gzip) | 15 Des 2026 |
| 78 tempat (nama, kategori, alamat, koordinat, telepon, jam buka, catatan, tautan Maps) | Google Maps, pencarian di browser, dikumpulkan manual terbatas | `src/lib/main-wam/peta/seed.ts` (dihasilkan) dan seed di migrasi `202612150005` | 15 Des 2026 |
| Titik pusat | Deck: Klub Bunga Theme Park Hotel | `HOTEL_DEFAULT` di `src/lib/main-wam/peta/geo.ts`, tabel `mw_map_center` | 15 Des 2026 |

Data tempat dipakai apa adanya. Tidak ada foto, ulasan, atau rating Google yang disimpan. Tidak ada jam buka atau telepon yang
dikarang: yang tidak terbaca saat pengumpulan dibiarkan kosong, dan layar tidak menggambar barisnya.

Bahan mentah dan catatan pengumpulan ada di `D:\projects\events\2027-01-werkudara-wam\aplikasi\prototipe\peta-data\`
(`poi-google.json`, `dasar-osm.json`, `LOG.md`).

## Cara membangun ulang

### Dasar peta (bila titik pusat berubah lebih dari sekitar 100 m, atau jalan baru perlu masuk)

Admin menandai "Dasar peta perlu dibangun ulang" bila titik pusat bergeser lebih dari 100 m dari pusat dasar peta.

1. Di `D:\projects\events\2027-01-werkudara-wam\aplikasi\prototipe\peta-alat\bangun-peta.mjs` ubah konstanta `PUSAT` (titik pusat)
   bila hotelnya berganti; radius 3 km tetap. Dari folder `prototipe\` jalankan `node peta-alat/bangun-peta.mjs --osm-api`
   (API resmi OpenStreetMap, petak 3x3 berurutan, jeda 2,5 detik, cache mentah di `peta-data\osm-mentah\`; `--ulang` mengabaikan
   cache). Hasilnya `peta-data\dasar-osm.json` (lingkaran, untuk aplikasi).
2. Salin `dasar-osm.json` ke `public/wam/peta/dasar-osm.json`.
3. Samakan `PETA_BASE_INFO` di `src/lib/main-wam/peta/base.ts` (pusat dan tanggal ambil). Tes `base.test.ts` membandingkan
   berkas dengan nilai itu.
4. Bentuk berkas: `ver` 1, `pusat`, `r` 3000, `d` (path SVG `j1`, `j2`, `j3`, `sg`, `air`, `taman`, `bgn` dalam meter dari pusat,
   x ke timur, y ke selatan), `nama` (nama jalan: teks, x, y, sudut, peringkat 1 sampai 3). Maksimal empat nama jalan utama
   digambar pada zoom awal.

### Tempat (seed)

`node scripts/main-wam-peta-seed.mjs <poi-google.json>` menghasilkan ulang `src/lib/main-wam/peta/seed.ts` dan blok seed di
migrasi. Setelah migrasi dijalankan, tempat dikelola di Admin; seed hanya memasukkan baris yang belum ada
(`ON CONFLICT DO NOTHING`), jadi perubahan panitia tidak tertimpa.

## Atribusi

Dasar peta memakai data OpenStreetMap, berlisensi ODbL, yang mewajibkan atribusi. Peta selalu menampilkan
"Data peta © kontributor OpenStreetMap" di sudut bawah, dengan tautan ke https://www.openstreetmap.org/copyright.
Jangan menghapus atau menyembunyikannya. Data tempat dari Google Maps tidak memakai tampilan atau tile Google; kartu peta tidak
memuat peta Google.

## Migrasi

`supabase/migrations/wam-2026/202612150005_main_wam_peta.sql`. LOCAL REVIEW ONLY: pemilik yang menjalankannya.
Membuat `mw_map_places` dan `mw_map_center` (RLS aktif, hanya `service_role`) dan seed 78 titik serta titik pusat.

Sebelum migrasi dijalankan:

- peta peserta memakai 78 titik bawaan kode dan hotel dari deck, jadi langsung jalan;
- Admin → Peta sekitar hotel menampilkan titik itu baca-saja dan menjawab "menunggu pembaruan sistem" bila ada yang disimpan;
- tidak ada galat yang tampak oleh peserta.

## Verifikasi panitia sebelum acara

Angka dari catatan pengumpulan (15 Des 2026). Semuanya bisa diperbaiki di Admin → Peta sekitar hotel.

- [ ] **26 titik tanpa jam buka.** Di daftar Google hanya tampil status hari itu (misalnya "Tutup pukul 21.00"), bukan jam buka
      lengkap, jadi tidak disimpan. Lengkapi lewat Ubah, atau biarkan: baris jam tidak digambar.
- [ ] **47 alamat hanya berupa potongan jalan** (tanpa kecamatan, kota, atau kode pos; 31 titik lain beralamat lengkap dari
      panel tempatnya). Lengkapi bila alamat akan disalin peserta.
- [ ] **Telepon kosong di 21 titik** (19 di antaranya bukan ATM). Telepon ATM tidak pernah tampil karena isinya call center
      bank; jangan diisi dengan nomor itu.
- [ ] **Tautan Google Maps 47 titik belum dibuka satu per satu.** 31 tautan yang dibuka sampai ke tempat yang sama dengan
      daftar; sisanya memakai rumus yang sama (Maps URLs API dengan place ID) tetapi belum diuji. Buka tombol "Lihat di Google
      Maps" tiap titik dan pastikan sampai ke tempat yang benar.
- [ ] **Catatan bergaya pengumpul** (misalnya "belum terbaca", "call center") tidak tampil ke peserta, tetapi ditandai di Admin
      sebagai "Ada catatan pengumpul data". Selesaikan lalu hapus catatannya.
- [ ] **Hotel belum final.** Bila hotel berganti: ganti titik pusat di Admin, bangun ulang dasar peta (bagian atas), lalu periksa
      titik mana yang jatuh di luar 3 km (ditandai di Admin dan tidak tampil ke peserta).
- [ ] **Stasiun Malang Kota Baru** (19 sampai 21 km, di luar peta): hanya dibuka lewat nama, mode mobil. Periksa hasilnya.
- [ ] Buka peta sekali di HP sungguhan (iPhone dan Android): geser, cubit, Lokasiku, Arah. Belum diuji di perangkat saat ditulis.

## Warna peta

Semua warna peta ada di satu tempat, variabel `--mw-map-*` di `src/components/main-wam/theme/theme.module.css`, dengan tiga blok
(terang, gelap, gelap otomatis). Komponen peta tidak memuat warna keras (dijaga `colors.test.ts`). Mengganti tema tinggal menukar nilai
variabel ini.

### Set 1: nilai sekarang (selaras tema aplikasi yang berlaku)

| Variabel | Terang | Gelap |
| --- | --- | --- |
| `--mw-map-land` | #E8EEF7 | #0F1B3A |
| `--mw-map-outside` | #CBD7EA | #070E24 |
| `--mw-map-park` | #D3E7D9 | #0F2E33 |
| `--mw-map-water` | #BCD6F1 | #123566 |
| `--mw-map-building` | #D8E0EE | #16264E |
| `--mw-map-road-1` / `-2` / `-3` | #FFFFFF / #FFFFFF / #F5F8FC | #5873B8 / #445F9F / #2E4580 |
| `--mw-map-casing` | #BAC8DE | #0A1330 |
| `--mw-map-ring` (cincin 1, 2, 3 km) | #55688F | #8FA6D6 |
| `--mw-map-label` (nama jalan) | #2F4068 | #C9D6F2 |
| `--mw-map-user` (titik Lokasiku) | #1F5FE0, tepi #FFFFFF | #4DA3FF, tepi #0B1638 |
| `--mw-map-pin` (pin Hotel) | `--mw-gold` (satu aksen), ikon `--mw-on-gold` | sama |
| `--mw-map-dot-makan` | #D4622A | #F08A55 |
| `--mw-map-dot-belanja` | #C2417A | #E56A9C |
| `--mw-map-dot-kesehatan` | #1E8E5A | #3DBE84 |
| `--mw-map-dot-atm` | #0E7C86 | #2BB4BF |
| `--mw-map-dot-ibadah` | #7A5BC7 | #9C84E6 |
| `--mw-map-dot-wisata` | #1C86C8 | #4BAAE6 |
| `--mw-map-dot-lainnya` | #5E6B85 | #9AA7C2 |
| `--mw-map-dot-on` (ikon di dalam titik) | #FFFFFF | #0B1638 |

Kontras yang dihitung (rumus WCAG): nama jalan terhadap daratan 8,8:1 (terang) dan 11,6:1 (gelap); titik terhadap daratan
3,2 sampai 4,6:1 (terang) dan 5,5 sampai 7,2:1 (gelap); ikon di dalam titik 3,8 sampai 5,4:1 (terang). Ikon dan titik adalah
grafik (batas 3:1); nama tempat selalu ada di teks sheet dan daftar. Belum dilihat di layar HP sungguhan.

### Set 2: nilai KV (dari desain FigCraft, `figcraft\LOG.md` Update 7 dan `tokens-wam.json`)

Dipakai bila aplikasi nanti berganti ke tema KV. Belum diterapkan.

| Variabel | Nilai KV |
| --- | --- |
| `--mw-map-land` | #F4EBE4 |
| `--mw-map-road-1` / `-2` / `-3` | #FFFFFF |
| `--mw-map-casing` (tepi jalan) | #E4D5CB |
| `--mw-map-water` | #CBE4F2 |
| `--mw-map-park` | #D3E9D8 |
| `--mw-map-building` | #EADFD6 |
| `--mw-map-pin` (pin Hotel: satu-satunya vermilion, pin terbesar) | #C8320E |
| `--mw-map-dot-makan` | #ED7333 (Sunset Orange) |
| `--mw-map-dot-belanja` | #F9BC4E (Sunrise Yellow) |
| `--mw-map-dot-kesehatan` | #9A273D (Burgundy) |
| `--mw-map-dot-atm` | #1551A0 (Honorable Blue) |
| `--mw-map-dot-ibadah` | #72C29C (Lime Green) |
| `--mw-map-dot-wisata` | #00A3E9 (Ice) |
| `--mw-map-dot-lainnya` | #5A5F66 |
| Garis tepi titik (tinta) | #2B2E33, 1 px |
| `--mw-map-user` (Lokasiku) | #1551A0, cincin putih, lingkar akurasi |

Catatan dari desain KV: empat warna titik yang terang (Makan, Belanja, Ibadah, Wisata) tidak mencapai kontras 3:1 terhadap daratan
bila berdiri sendiri; mereka terbaca berkat garis tepi tinta 1 px. Bila KV dipakai, garis tepi tinta itu wajib ada
(`--mw-map-dot-edge` di tema sekarang adalah warna permukaan; ganti menjadi tinta). Warna Wisata (Ice) ditambahkan desainer agar tujuh
kategori terbedakan; brief hanya menyebut lima ditambah satu netral.

## Berkas utama

| Bagian | Berkas |
| --- | --- |
| Logika murni (jarak, tautan Maps, tampilan dan penjepit, tempat, pemetaan sesi, titik, cadangan) | `src/lib/main-wam/peta/*.ts` |
| Baca dan tulis di server (tabel, cadangan, Admin) | `src/lib/server/main-wam/peta/{store,read,admin}.ts`, `src/app/api/admin/wam2026/peta/**` |
| Layar peserta (peta, sheet, daftar, keadaan, kartu) | `src/components/main-wam/peta/*`, `src/app/wam/acara/(app)/peta/**` |
| Admin | `src/components/admin/wam-acara/peta/*`, `src/app/admin/wam2026/peta/page.tsx` |
| Teks | `src/lib/main-wam/i18n/{id,en}/peta.ts` |
| Pratinjau semua keadaan | `/dev-preview/wam2026/peta` (`?layar=<keadaan>&lang=en`) |
