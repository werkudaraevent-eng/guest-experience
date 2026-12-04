# Standar tampilan admin Journey

Disepakati 21 November 2026. Berlaku untuk semua halaman admin: Beranda, editor acara, halaman tamu dan
operasional, super admin, Admin WAM, TV, dan HR. Tujuannya satu: **orang awam bisa langsung memakainya
tanpa diajari**, di laptop maupun HP. Halaman yang dirombak mengikuti standar ini; halaman lama
menyusul satu per satu.

Acuan: pola CMS yang dikenal awam (Notion, Webflow, Shopify), pedoman UX skill `ui-ux-pro-max`
(formulir, sentuhan, navigasi, aksesibilitas), dan `brain/aturan/desain-ui.md`.

## 1. Kerangka setiap halaman

Sejak 2 Desember 2026 semua admin memakai **menu samping** (opsi B "Menu ikut acara", prototipe di
`/dev-preview/admin-samping`), satu kerangka untuk semua: `ConsoleShell` di `src/components/console`.

1. **Menu samping** di kiri (latar abu-abu), halaman di satu panel putih di kanan.
   - Atas: logo dan nama area, nama orang, tombol ciutkan (menu jadi deret ikon, diingat per perangkat).
   - Kotak cari (Ctrl K) untuk melompat ke halaman atau acara mana pun.
   - **Beranda** (`AdminHomeFrame`): Beranda, tiga acara yang terakhir diubah, semua aplikasi (dengan
     jumlah yang menunggu), lalu Super admin dan Keluar di bawah.
   - **Di dalam satu acara** (`EventFrame`): "← Semua acara" di atas, kartu acara (foto, judul, jenis,
     status), lalu hanya halaman acara itu dalam kelompok **Isi**, **Tamu**, **Operasional**
     (Friday Sharing: **Donasi**). Di bawah: buka halaman tamu (tab baru), Keluar.
   - **Di dalam satu aplikasi** (Admin WAM, TV, HR, Coffee, Wellbeing, Data karyawan, Super admin):
     "← Menu utama" di atas, lalu halaman aplikasi itu.
2. **Kepala halaman** di panel: nama acara kecil di atas, judul halaman, status dan terakhir disimpan,
   dan **satu** aksi utama di kanan.
3. **Isi**, memakai salah satu dari tiga pola di bawah (Daftar, Formulir, Ringkasan).
4. Di bawah 1024 px menu samping menjadi laci dari tombol ☰; halaman acara juga punya **tab** di bawah
   kepala, digeser ke samping, tab yang aktif selalu terlihat.

Pindah antarhalaman lewat menu tidak memuat ulang layar (`next/link`). Halaman dengan perubahan yang
belum disimpan (editor) bertanya dulu sebelum ditinggalkan.

### Tiga pola isi halaman

- **Daftar** (tamu, RSVP, foto, donasi, akun): lihat bagian 3. Ditambah: chip saringan yang sekaligus
  angka ringkasan, klik orang membuka **lembar samping** (detail + aksi), pilih beberapa baris
  memunculkan **bilah aksi massal** yang menempel di bawah, hapus selalu lewat konfirmasi.
- **Formulir** (editor): lihat bagian 4. Bagian dilipat dengan tanda "Perlu diisi", simpan otomatis
  dengan status, pratinjau langsung yang menyorot bagian yang sedang diisi, Terbitkan menyebut apa
  yang kurang dengan tautan ke kolomnya.
- **Ringkasan** (halaman awal sebuah acara atau aplikasi): angka penting di atas, lalu langkah yang
  belum selesai ("2 dari 4 selesai") dengan tombol langsung ke halamannya, lalu yang terbaru.

## 2. Bahasa

- Kata sehari-hari, bukan istilah teknis: "Simpan", "Terbitkan", "Buka halaman tamu",
  bukan "Submit", "Publish", "Deploy", "slug", "RSVP endpoint".
- Tombol diawali kata kerja dan menyebut bendanya: "Buat acara", "Tambah tamu", "Unduh Excel".
- Status selalu memakai kata yang sama dan warna yang sama:
  **Draf** (kuning), **Akan datang** (hijau), **Hari H** (merah muda), **Selesai** (biru),
  **Arsip** (abu-abu), **Tayang** (hijau).
- Pesan galat menyebut apa yang salah dan cara memperbaikinya, di bawah kolomnya.
- Kosong bukan kesalahan: halaman kosong mengajak ("Belum ada tamu. Tambah tamu pertama").

## 3. Daftar (acara, tamu, RSVP, foto, akun)

- Satu baris per item: gambar kecil, judul, keterangan, status, lalu aksi di kanan.
- **Klik baris = buka/kelola.** Tombol ↗ = buka di tab baru (halaman tamu, aplikasi).
- Aksi jarang dan berbahaya di menu ⋯ (Duplikasi, Arsipkan, Hapus). Hapus selalu lewat konfirmasi.
- Di atas daftar: saringan berupa chip dengan jumlahnya, kolom cari, dan tombol tambah di kanan.
- Di HP tabel menjadi daftar; kolom yang tidak penting disembunyikan, bukan digeser.

## 4. Editor (formulir)

- **Menu samping + pratinjau besar** (dipilih 22 Nov 2026, opsi D di `/dev-preview/editor-opsi`):
  daftar bagian yang jelas di kiri, dikelompokkan; pratinjau besar mengisi sisa layar dan selalu tampil
  utuh (tidak ada bagian HP yang tertinggal di bawah layar). Berlaku untuk semua jenis acara kecuali
  Kartu dan E-Guide, yang editornya memang lain.
- Di desktop (sejak 3 Des 2026): klik satu bagian, isinya **menggantikan daftar** di kolom kiri, dengan
  "← Semua bagian" di bilah atas yang menempel dan "Lanjut: bagian berikutnya" di bawah formulir.
  Sebelumnya isi terbuka di dalam menu, sehingga bagian lain terdorong ke bawah dan halaman perlu
  digulir sangat jauh (Identitas & undangan sampai 4.100px; sekarang 2.300px).
- Contoh kalimat panjang (kolom teks panjang dengan lebih dari 3 contoh) dilipat di bawah kolomnya:
  "Pakai contoh kalimat (8)". Contoh pendek tetap tampil sebagai chip.
- Di HP dan tablet: menu menjadi daftar; ketuk satu bagian, isinya terbuka sebagai **lembar penuh**
  dengan tombol "Lihat pratinjau" dan "Selesai".
- Satu kartu per bagian. Yang wajib di atas; yang jarang dipakai dilipat ("Pengaturan lanjutan").
- Setiap kolom punya **label yang terlihat**, contoh isian sebagai placeholder, dan petunjuk singkat
  bila perlu. Tidak ada kolom tanpa label.
- **Simpan otomatis** dengan status yang selalu terlihat: "Menyimpan…", "Tersimpan 10.42",
  "Gagal menyimpan · Coba lagi". Tombol Simpan tetap ada untuk yang ingin yakin.
- Bagian yang belum lengkap diberi tanda di daftar bagian ("Perlu diisi"), dan Terbitkan
  menyebut apa yang masih kurang, dengan tautan langsung ke kolomnya.
- Pilihan sedikit = tombol/chip, bukan dropdown. Tanggal dan jam memakai pemilih bawaan perangkat.
- Unggah foto: seret-lepas atau ketuk, pratinjau langsung, potong/geser titik fokus.

## 5. Pratinjau seperti aslinya

- Pratinjau memakai **halaman tamu yang sebenarnya** (komponen yang sama, font, foto, warna),
  bukan gambar tiruan, dan ikut berubah saat mengetik, termasuk yang belum disimpan.
- Ukuran asli perangkat: **HP 390×844** (bawaan), tablet, dan desktop, bisa dipilih.
- Kolom yang sedang diisi disorot di pratinjau; ketuk bagian di pratinjau membuka kolomnya.
- Bisa melihat fase (Sebelum acara, Hari H, Setelah acara) dan bahasa (ID/EN).
- Tombol "Buka di tab baru" untuk melihat layar penuh.

## 6. HP

- Semua bisa dilakukan dari HP; tidak ada halaman yang perlu digeser ke samping (diuji di 320 px).
- Editor di HP: dua tab di atas, **Isi** dan **Pratinjau**; tombol Simpan/Terbitkan menempel di bawah.
- Formulir, detail, dan menu terbuka sebagai **lembar dari bawah** (bottom sheet).
- Target sentuh minimal 44 px, jarak antar target minimal 8 px.
- Teks isian minimal 16 px supaya HP tidak memperbesar layar saat mengetik.

## 7. Rasa aplikasi (bukan situs lama)

Sesuai `brain/aturan/desain-ui.md`:
- Pindah halaman tidak memuat ulang seluruh layar; kerangka tetap, isi berganti.
- Data tersimpan di cache dan diperbarui diam-diam; loading berupa kerangka per bagian.
- Setiap aksi langsung terlihat hasilnya, dengan status (menyimpan, berhasil, gagal + coba lagi).

## 8. Tampilan

- Latar abu-abu muda, kartu putih bergaris tipis, sudut 12–16 px, satu warna utama (biru Werkudara).
- Foto dan logo asli di depan; tanpa ilustrasi tiruan. Tanpa ungu, tanpa gradasi berat.
- Hover: kartu/baris naik 2 px atau berganti latar; foto membesar sedikit di dalam bingkainya.
- Gerak 150–300 ms, mati bila perangkat memakai "kurangi gerak".
- Kontras teks minimal 4,5:1; setiap tombol ikon punya nama untuk pembaca layar.

## 9. Sebelum push

- [ ] Kerangka (bagian 1) dan bahasa (bagian 2) sesuai.
- [ ] Dicek di 1440, 768, 390, dan 320 px: tidak ada geser ke samping, tidak ada yang bertumpuk.
- [ ] Semua aksi punya status; hapus lewat konfirmasi.
- [ ] Tes, lint, typecheck, dan build lulus.

## Urutan penerapan

1. Beranda — selesai (21 Nov 2026); di menu samping (2 Des 2026).
2. Semua halaman acara di menu samping, kepala halaman, tab di HP — selesai (2 Des 2026; menggantikan
   kepala bertab 21 Nov 2026).
3. Aplikasi (WAM, WAM 2026, TV, HR, Coffee, Wellbeing, Data karyawan, Super admin): "← Menu utama" — selesai (2 Des 2026).
4. Isi editor acara: menu samping + pratinjau besar — selesai (22 Nov 2026). Simpan otomatis menyusul.
5. Tamu dan RSVP: daftar sesuai bagian 3, tambah dan ubah tamu di lembar samping — selesai (27 Nov 2026). Dirapikan lagi 2 Des 2026: Daftar tamu berupa tabel ringkas (satu status per tamu, baris 56px, 100 per muat), centang untuk Kirim undangan, Kirim pengingat, atau Salin tautan sekaligus, kirim WhatsApp berurutan, dan rincian tamu di lembar samping. Formulir: Satu tamu atau Banyak dari Excel, pendamping pakai tombol − dan +, lalu Simpan dan tambah lagi. RSVP di layar sempit: kartu pendek yang hanya menampilkan isian yang terisi. RSVP punya tombol **Tambah jawaban** untuk tamu yang menjawab lewat telepon, chat, atau langsung: bisa dipilih dari daftar tamu, ditandai Diisi panitia, dan langsung masuk hitungan BEO (BEO menautkan ke sana). Jawaban Diisi panitia punya tombol **Ubah**; Hapus ada di bawah lembar Ubah. Jawaban yang diisi tamu sendiri tidak bisa diubah panitia. Menunggu migrasi `202612080001_rsvp_admin_entry.sql`.
   Bilah aksi massal dan check-in menyusul.
6. Halaman Ringkasan per acara.
7. BEO, Galeri, Survei, Donasi.
