# Pembagi kelompok adil

Keputusan produk: `KONTRAK.md` nomor 48. Mesinnya modul murni `src/lib/main-wam/admin/group-balance.ts` (tes: `group-balance.test.ts`).
Belum ada layar Admin untuk menjalankannya. Hasilnya berupa usulan yang ditinjau pemilik, lalu dipasang lewat impor kelompok yang sudah ada.

## Cara kerja

- **Aturan keras**: tiap orang tepat satu kelompok, ukuran dalam `minSize` sampai `maxSize` (bawaan 4 sampai 5; selisih antar kelompok selalu paling banyak satu), orang terkunci tetap di kelompoknya,
  dan kelompok yang memuat orang terkunci mempertahankan ukurannya selama pencarian (ukuran terbesar lebih dulu ke kelompok dengan kunci terbanyak).
  Jumlah kelompok dihitung sendiri (paling sedikit kelompok yang membuat ukuran tidak melebihi `maxSize`; dengan bawaan 4 sampai 5, 69 orang menjadi 14 kelompok: 13 berisi 5 dan 1 berisi 4), atau diisi lewat `groupCount`.
  Ukuran yang tidak masuk akal (bukan bilangan bulat, di bawah 1, atau batas atas di bawah batas bawah) ditolak dengan `BalanceError`; jumlah kelompok yang membuat ukuran keluar dari rentang hanya memberi peringatan.
- **Sasaran lunak**: jumlah penyimpangan berbobot, diperkecil. Tiap parameter dinilai per kelompok, jadi menukar dua orang cukup menghitung ulang dua kelompok.
- **Pencarian**: penugasan awal berimbang (diurutkan menurut level, dibagi bergantian maju dan mundur), lalu tukar dua orang atau pindahkan satu orang dari kelompok besar ke kecil
  dengan simulated annealing, beberapa percobaan awal, lalu perbaikan serakah sampai tak ada langkah tunggal yang membantu.
  Seed yang sama dengan data yang sama menghasilkan kelompok yang sama.
- **Laporan keadilan**: biaya total, skor keadilan 0–100, dan per parameter: hasil, rata-rata 1000 pembagian acak, batas terbaik bila parameter itu diutamakan sendirian,
  skor (0 = tidak lebih baik dari acak, 100 = sebaik batas itu), serta kelompok terburuknya. `facts` memuat hitungan yang mudah dibaca (pasangan sedepartment, kelompok dengan dua senior, dan seterusnya) bersama nilai acaknya.
- **Orang yang harus sekelompok**: kunci keduanya (atau lebih) ke nomor kelompok yang sama lewat `locks`, misalnya `{ idA: 5, idB: 5 }`. Tidak ada fitur terpisah.
  Kelompok itu otomatis salah satu yang terbesar (7 bila ada tiga kelompok berisi 7), dan ukurannya tidak berubah selama pencarian. Kunci yang melebihi ukuran kelompok ditolak dengan `BalanceError`.
  Perilaku ini baru sejak 15 Des 2026: sebelumnya pindah orang antara kelompok besar dan kecil bisa mengecilkan kelompok berkunci, sehingga kelompok pasangan terkunci sering berakhir berisi 6.
- **Alternatif**: `proposeGroups(input, 3)` memberi usulan utama (biaya terkecil) dan tiga usulan dari seed berikutnya. `evaluateGroups` menilai pembagian yang sudah ada dengan laporan yang sama.
- **Memilih jumlah kelompok**: `groupCountOptions(total, { minSize, maxSize })` mendaftar tiap jumlah kelompok yang membuat semua ukuran masuk rentang (kosong bila tidak ada, misalnya 8 orang dengan ukuran 5 sampai 7).
  `compareGroupCounts(input, { counts, alternatives })` menjalankan satu usulan per jumlah. Tiap jumlah punya acak dan batas terbaiknya sendiri, jadi skor 0–100 bisa dibandingkan maknanya; biaya mentah tidak, karena kelompok besar punya lebih banyak pasangan.

## Parameter

| Parameter | Bobot bawaan | Yang diukur |
| --- | --- | --- |
| `roommate` | 10 | Pasangan sekamar yang satu kelompok (butuh data kamar) |
| `unit` | 2 | Sebaran unit business menurut porsinya (TEE dan MRP tidak menumpuk) |
| `department` | 6 | Pasangan satu kelompok dari department yang sama |
| `division` | 2 | Pasangan satu kelompok dari division yang sama |
| `level` | 1,2 | Campuran level (pimpinan, senior, madya, magang, harian) menurut porsinya |
| `senior` | 2 | Pasangan pimpinan atau senior dalam satu kelompok |
| `mbtiAxis` | 0,8 | Jumlah E/I, S/N, T/F, J/P menurut porsinya, dan kelompok yang kehilangan satu kutub |
| `mbtiRepeat` | 1,5 | Tipe MBTI sama dalam satu kelompok (tiga orang atau lebih jauh lebih berat) |
| `mbtiUnknown` | 0,6 | MBTI kosong disebar merata |
| `roles` | 0,7 | Peran dalam tim (kunci 34) beragam |
| `comfort` | 0,8 | Nyaman di mana di acara kelompok (kunci 20) |
| `fitness` | 1 | Kesiapan aktivitas fisik (kunci 35) |
| `voice` | 0,6 | Cara menyampaikan pendapat di meeting (kunci E4) |
| `uncomfortable` | 0,5 | Aktivitas yang tidak nyaman (kunci 36) |
| `answersUnknown` | 1 | Yang belum mengisi kuesioner disebar merata |
| `interests` | 2,5 | Tiap orang punya minat sama dengan anggota lain (hobi 17, aktivitas 21, genre 37) |
| `wants` | 1,5 | Rekan yang ingin dikenal (kunci 23) ada di kelompoknya |
| `coordDept` | 0,5 | Ada rekan dari department yang paling sering ia ajak koordinasi (kunci E1) |

Bobot bisa diganti lewat `weights`. Bobot bawaan disetel pada daftar 69 orang WAM 2026: department, division, dan MBTI berulang harus nol, minat dan rekan idaman ikut selama tidak merusak itu.
Menaikkan `coordDept` ke 1 atau lebih mulai merusak keseimbangan MBTI dan peran. MBTI atau kuesioner kosong dianggap netral: orangnya tidak ditebak, hanya disebar merata.

## Privasi

Hanya jawaban kuesioner tingkat **rekan** dan **fasil** yang boleh masuk, sesuai teks kuesioner ("jawabanmu dipakai untuk menyusun kelompok, kegiatan, kamar").
Jawaban tingkat `hr`, `hronly`, `pilih`, dan `anon`, tanggal lahir, kesehatan, alergi, fobia, rokok, kamar, dan kontak darurat tidak punya tempat di tipe masukan (`BalancePerson`),
dan tes membaca sumber modul untuk memastikannya. Jawaban "kebutuhan khusus kegiatan" (14d) tingkat fasil, tetapi dekat dengan kesehatan, jadi sengaja tidak dipakai.
Data per orang yang ditarik untuk satu kali hitung disimpan di luar repo dan dihapus setelah usulan jadi; tes memakai data sintetis.

## Memakai ke Admin

1. Susun `BalancePerson[]`: unit, department, division, level (`deriveLevel(jabatan)`), MBTI (`normalizeMbti`), jawaban rekan/fasil, `wants` (id), `roommates` (id, bila kamar sudah ada).
2. `const { main, alternatives } = proposeGroups({ people, seed: 1 }, 3)`, lalu periksa `main.fairness`, `main.params`, dan `main.facts`.
   Untuk ukuran lain, tambahkan `minSize` dan `maxSize` (WAM 2026: `minSize: 5, maxSize: 7`), dan `groupCount` bila jumlahnya sudah dipilih (WAM 2026: 11).
   Untuk memilih jumlahnya dulu, jalankan `compareGroupCounts({ people, minSize: 5, maxSize: 7 }, { alternatives: 3 })`.
3. `groupsToPaste(main.groups, id => fullName(id))` menghasilkan tempelan `Kelompok / Nama kelompok / Nama karyawan / Koordinator` yang dibaca `parseGroupPaste`.
   Nama kelompok bawaan "Tim N" hanya nama kerja; ganti sebelum menempel.
4. Setelah pemilik setuju, tempel di Admin WAM → Main WAM → Kelompok → Impor. Pratinjau memeriksa baris demi baris sebelum menyimpan (disimpan lewat `importGroups`).

## WAM 2026: ukuran 5 sampai 7

Pada 15 Des 2026 pemilik mengubah ukuran kelompok dari 4 sampai 5 menjadi 5 sampai 7 orang, dengan parameter dan bobot yang sama. Untuk 69 orang, jumlah kelompok yang memenuhi:
10 (9 berisi 7, 1 berisi 6), 11 (3 berisi 7, 8 berisi 6), 12 (9 berisi 6, 3 berisi 5), dan 13 (4 berisi 6, 9 berisi 5). Berkas hasilnya `kelompok-usulan-5sd7-2026-12-15.xlsx` ada di folder event dan memuat nama, jadi tidak ada di repo.

| Kelompok | Skor usulan utama | Rata-rata skor 4 seed | Biaya usulan utama | Pasangan sedepartment (batas bawah) | Kelompok 2+ senior (batas bawah) |
| --- | --- | --- | --- | --- | --- |
| 10 | 89,6 | 87,9 | 167,2 | 5 (5) | 7 (7) |
| **11** | **90,0** | **89,5** | **165,7** | 3 (3) | 6 (6) |
| 12 | 81,1 | 87,2 | 167,3 | 2 (2) | 5 (5) |
| 13 (tambahan) | 89,1 | 88,3 | 167,9 | 1 (1) | 4 (4) |
| 14 (usulan lama, 4 sampai 5) | 87,6 | | 175,0 | 0 (0) | 3 (3) |

- **Rekomendasi 11 kelompok.** Selisih antar jumlah kecil (1,6 sampai 2,3 poin pada rata-rata empat seed) dan masih dalam kisaran antar seed (10 kelompok berskor 79,8 sampai 91,1 pada empat seed),
  jadi 10 atau 12 juga layak. 11 dipilih sebagai jalan tengah antara banyaknya kelompok untuk Bingo dan misi dengan keadilan komposisi: biaya usulan utamanya terendah, skornya paling rapat antar seed (89,2 sampai 90,0), rata-rata 6,3 orang per kelompok.
- **Batas bawah** dihitung dari data: 14 orang Sales & Marketing di 11 kelompok memaksa 3 pasangan sedepartment, dan 17 pimpinan dan senior memaksa 6 kelompok berisi dua. Usulan mencapai kedua batas itu.
- **Skor kelompok 12 yang rendah** (81,1 dibanding 88,8 sampai 89,4 pada seed lain) berasal dari satu orang yang hanya punya satu minat sama dengan rekannya. Parameter minat acaknya hampir nol, jadi satu orang menggeser skor total beberapa poin. Pilihan usulan utama menurut biaya berbobot, bukan skor, jadi kasus seperti ini bisa terjadi.
- **Parameter lemah di 11 kelompok** (skor 0–100): department yang sering dikoordinasi 5 (hampir seperti acak; bobotnya paling rendah), rekan yang ingin dikenal 42 (21 dari 39 orang satu kelompok dengan rekan idamannya, acak 8), kenyamanan 70, aktivitas tidak nyaman 71, peran tim 74.
- **Bobot tidak diubah.** Uji pada 11 kelompok (rata-rata delapan usulan, tenaga hitung lebih ringan): `mbtiAxis` 1,6 dan `roles` 1,4 menurunkan biaya MBTI per dimensi dari sekitar 16 ke 10,5 dan peran tim dari 25 ke 18, tetapi rekan idaman yang sekelompok turun dari sekitar 23 ke 20 dari 39.
  Pasangan sedepartment, sedivision, dan MBTI sama tidak berubah. Menaikkan bobot itu menukar rekan idaman dengan keseimbangan MBTI dan peran, jadi keputusan pemilik.
- **Beda dengan usulan 4 sampai 5**: kelompok besar membuat pasangan sedepartment (3 dibanding 0) dan kelompok dengan dua pimpinan atau senior (6 dibanding 3) tak terhindar, tetapi peran tim lebih lengkap (6,5 dari 7 dibanding 6,2) dan rekan idaman lebih sering sekelompok (21 dibanding 16 dari 39).
  Skor kedua usulan tidak langsung sebanding karena memakai acak dan batas untuk jumlah kelompok masing-masing.

## WAM 2026: dua orang harus sekelompok (permintaan pemilik, 15 Des 2026)

Permintaan pemilik: dua orang ini satu kelompok, dan kelompok itu berukuran 7. Dipasang sebagai kunci (lihat Orang yang harus sekelompok), 11 kelompok tetap 7, 7, 7 dan 6 sebanyak delapan, bobot tidak diubah.
Berkas hasilnya `kelompok-usulan-5sd7-sekelompok-2026-12-15.xlsx` ada di folder event (memuat nama, tidak ada di repo). Delapan seed dicoba (24 percobaan awal, 150000 langkah, acak 1000 pembagian).

| Usulan | Seed | Biaya | Skor | Pindah dari susunan terpasang |
| --- | --- | --- | --- | --- |
| Utama (biaya terkecil) | 1 | 165,2 | 79,2 | 45 dari 69 |
| Alternatif 1 | 8 | 167,3 | 90,0 | 36 |
| Alternatif 2 | 5 | 167,8 | 88,2 | 47 |
| Alternatif 3 | 4 | 168,3 | 90,1 | 44 |
| Susunan terpasang (tanpa syarat itu) | | 165,7 | 89,9 | 0 |
| Perubahan minimal: tukar dua orang di susunan terpasang | | 174,1 | 89,4 | 2 |

- **Skor usulan utama lebih rendah dari biayanya.** Biaya terkecil (165,2) berasal dari satu orang yang hanya punya satu minat sama dengan rekannya dan satu pasangan MBTI sama. Parameter minat acaknya hampir nol, jadi satu orang membuat skornya 0 dan menarik skor total ke 79,2.
  Pilihan usulan utama menurut biaya, bukan skor. Alternatif 1 (seed 8) berbiaya 2,1 lebih besar, tanpa pasangan MBTI sama dan tanpa orang yang minatnya kurang, skor 90,0; pemilik yang memilih.
- **Batas bawah tercapai** pada usulan utama: 3 pasangan sedepartment dan 6 kelompok berisi dua pimpinan atau senior; 0 pasangan sedivision.
- **Parameter lemah di usulan utama** (skor 0–100): minat sama 0 (satu orang), department yang sering dikoordinasi 4, rekan idaman 44 (22 dari 39 orang satu kelompok dengan rekan idamannya, acak 8), aktivitas tidak nyaman 69, MBTI per dimensi 71, kenyamanan 75.
- **Banyak yang pindah** karena usulan dicari ulang dari awal, bukan digeser dari susunan terpasang. Nama kelompok dicocokkan dengan susunan terpasang menurut tumpang-tindih anggota terbesar (kelompok berisi dua orang tadi bernama Tugu), supaya perpindahan paling sedikit.
  Bila yang penting sedikit perpindahan, tukar satu orang di kelompok Tugu dengan satu orang dari kelompok yang berisi pasangannya: dua orang pindah, biaya 174,1, skor 89,4.

## Admin: halaman Kelompok

Pemilik bertanya "dimana kelompok team nya?" karena basis data sudah berisi 11 kelompok (69 anggota, belum ada koordinator) tetapi tidak ada layar yang menampilkannya. Keputusan 49: Admin dan Panitia boleh mengganti nama dan memindahkan peserta. Sisi peserta tidak berubah (kartu Saya, Misi, Bingo; keputusan 27 tetap berlaku).

**Halaman.** Admin: `/admin/wam2026/kelompok` (menu samping "Kelompok", grup "Untuk peserta"). Panitia: `/wam2026/kelola/kelompok` (kartu "Kelompok" di hub Panitia, izin `kelola`). Pratinjau tanpa masuk (404 di produksi):
`/dev-preview/wam2026/admin/kelompok?layar=daftar|memuat|kosong|menunggu|galat|berhasil|ukuran|koordinator|cari|anggota|pindah|tukar|massal|impor` dan `/dev-preview/wam2026/panitia?layar=k09&varian=memuat|kosong|belum|galat|ukuran`.

**Admin.** Tabel 11 kelompok: nomor, nama yang disunting langsung (Enter atau Simpan, Escape atau Batal), ukuran dengan penanda di luar 5 sampai 7, koordinator atau "Belum ada koordinator", dan tombol Lihat anggota. Lembar anggota: pilih beberapa orang, Jadikan atau Kosongkan koordinator, Pindahkan. Pindah satu orang menampilkan ukuran tujuan sebelum dan sesudah, peringatan di luar 5 sampai 7 (hanya peringatan), pilihan Tukar dengan satu anggota tujuan agar ukuran tetap, dan kalimat konfirmasi ("X dari Kelompok A ke Kelompok B"). Pindah massal memindahkan beberapa orang ke satu kelompok. Cari peserta lintas kelompok menunjukkan kelompoknya. "Belum punya kelompok" mendaftar peserta aktif yang tidak ada di kelompok mana pun dan langsung memasukkannya. Tempel kelompok memakai `parseGroupPaste` dengan pratinjau perpindahan dan ukuran (`importPlan`). Memuat memakai skeleton, galat memakai pesan server, simpan berhasil memakai toast.

**Panitia (ringkas, HP).** Pemilik menyetujui pada 16 Des 2026 bahwa Panitia juga boleh mengganti nama, memindahkan peserta, dan mengatur koordinator. Tata letaknya mengikuti FigCraft batch 6a (p01 sampai p12), dengan komponen aplikasi yang sudah ada. Daftar kelompok (nomor, nama, koordinator atau "Belum ada koordinator", jumlah orang hijau di 5 sampai 7 dan kuning di luarnya), kolom "Cari peserta di semua kelompok" yang menunjukkan kelompok tiap orang, dan baris "Belum punya kelompok" di akhir. Selebihnya lembar di atas daftar:
- Lembar kelompok: koordinator dengan "Atur koordinator", "Ganti nama" (paling banyak 40, nama kembar ditolak), dan anggota dengan "Pindahkan" di tiap baris.
- Pindahkan: pilih kelompok tujuan dengan ukuran sekarang dan sesudahnya ("Sekarang 6 orang", "jadi 7"; kuning bila di luar 5 sampai 7, hanya peringatan). Bila ada ukuran yang keluar dari 5 sampai 7, tawaran "Tukar dengan" satu anggota tujuan supaya ukuran tetap, atau "Pindahkan tanpa tukar". Lalu pertanyaan "Pindahkan X?" sebelum menyimpan (dua langkah).
- Atur koordinator: pilih satu anggota, "Simpan koordinator" atau "Kosongkan koordinator".
- "Belum punya kelompok": daftar peserta acara tanpa kelompok, "Pilih kelompok" memakai lembar Pindahkan.
- Setiap perubahan memunculkan toast dengan "Batalkan" beberapa detik. Batalkan hanya di sisi klien: memindahkan orang kembali lewat API yang sama (dan menjadikan koordinator lama koordinator lagi), mengembalikan nama atau koordinator sebelumnya. Tidak ada tabel riwayat; memasukkan orang yang belum punya kelompok tidak bisa dibatalkan karena tidak ada operasi mengeluarkan orang dari kelompok.
Nama yang tampil nama panggilan dan department, tidak ada nama lengkap. Pindah massal, tempel, dan riwayat perubahan tidak ada di Panitia (riwayat belum disetujui pemilik); Admin memegang impor dan pindah massal, meski rute Panitia menerima beberapa perpindahan sekaligus. Mode demo menolak simpan (`requireMainWamApi`).

**Izin Panitia.** Rute Panitia memakai pemeriksa yang sama dengan semua alat Panitia lain, `apiOnlyFor(await requireMainWamApi(), "kelola")` (peran Panitia WAM dari `pw_event_staff`, modul tidak mematikannya): tanpa masuk 401, peserta, BOD, dan peran admin Pra WAM mendapat 404, panitia 200 (`access.test.ts`). Rute Admin tetap `requireApiAdmin()`, tidak dibuka untuk orang lain. Penulisnya satu: `moveGroupMembers`, `setGroupCoordinator`, dan `renameGroup` di `src/lib/server/main-wam/admin/groups.ts`, jadi kedua jalur memakai aturan yang sama.

**Aturan** (satu tempat: `src/lib/main-wam/admin/group-moves.ts`, dipakai layar dan server, jadi keduanya sepakat apa arti sebuah perpindahan):
- Satu orang satu kelompok, satu koordinator per kelompok (aturan basis data, tidak diubah).
- Nama kelompok: wajib, paling banyak 40 karakter, tidak boleh kembar dengan kelompok lain (tanpa membedakan huruf besar dan kecil). Server menolak dengan 409; impor yang membawa nama kembar juga ditolak.
- Ukuran 5 sampai 7 hanya peringatan, tidak pernah menghalangi.
- Koordinator yang pindah meninggalkan kelompok lamanya tanpa koordinator; orang yang masuk tidak pernah langsung jadi koordinator.
- Satu permintaan pindah paling banyak 100 orang dan tidak boleh memuat orang yang sama dua kali. Bila semuanya sudah di kelompok tujuan, tidak ada yang ditulis.

**Server.** Tanpa migrasi baru dan tanpa mengubah fungsi SQL. Pindah dan tukar menghitung susunan baru tiap kelompok yang berubah (`applyMoves`), lalu menyimpannya lewat `mw_admin_import_groups` yang sudah ada (satu transaksi, jadi tukar dua orang tidak pernah setengah jalan); koordinator memakai `mw_admin_set_group_members` dengan anggota yang sama.
- Fungsi baru di `src/lib/server/main-wam/admin/groups.ts`: `moveGroupMembers`, `setGroupCoordinator`, `renameGroup`, dan penjaga nama kembar (`assertFreeName`). Pembaca halaman panitia: `src/lib/server/main-wam/panitia/groups.ts` (`groupsBoard`, `changeGroup`).
- Rute Admin baru: `GET /api/admin/wam2026/kelompok` (daftar), `POST .../kelompok/pindah` (`{moves: [{employeeId, toGroupId}]}`), `PUT .../kelompok/[id]/koordinator` (`{employeeId}` atau null). Ganti nama memakai `PUT .../kelompok/[id]` yang sudah ada.
- Rute Panitia baru: `GET /api/wam/acara/kelola/kelompok`, `POST .../kelompok/pindah`, `PATCH .../kelompok/[id]` (`{name?, coordinatorId?}`). Semuanya lewat `apiOnlyFor(..., "kelola")`, cek asal, dan batas per orang.

**Diuji.** Logika (`group-moves.test.ts`), penulis server dengan basis data tiruan (`group-moves-server.test.ts`), rute Admin dan Panitia (termasuk izin dan pintu), tes DOM halaman Admin dan layar Panitia, daftar menu Admin, dan kartu hub Panitia. **Belum**: dibuka di browser (tampilan dan HP belum dilihat), dan belum dicoba pada basis data sungguhan.

## Peserta magang keluar dari kelompok (16 Des 2026)

Pemilik menulis "hilangkan intern" dan memilih mengeluarkan mereka dari kelompok. Sembilan orang berposisi `Intern` dihapus dari `mw_group_members` lewat satu perintah yang batal kecuali yang cocok tepat 9. Hasilnya 60 orang di 11 kelompok: enam kelompok berisi 5 dan lima kelompok berisi 6, semua dalam rentang 5 sampai 7. Tidak ada orang lain yang pindah, (pasangan yang waktu itu diminta sekelompok dipisah kemudian pada hari yang sama, lihat bagian Aturan terbaru). Sembilan orang itu tidak punya kelompok, tetapi masih karyawan aktif, jadi tampil di bagian "Belum punya kelompok" di Admin dan Panitia.

Skor keadilan 90,0 dan angka perbandingan acak dihitung untuk 69 orang, jadi tidak berlaku lagi apa adanya. Kalau pembagian dijalankan ulang, pakai 60 orang (data peserta tanpa posisi Intern) dan kunci pasangan yang diminta. Pemilik juga memutuskan mereka tidak ikut Wrapped dan gala dinner, jadi jumlah undangan gala dan peserta Wrapped adalah 60.

## Aturan penempatan tambahan (16 Des 2026)

Pemilik meminta peserta berdepartemen Corporate (CEO, Chief of Staff, Managing Director) berada di kelompok berisi 6 orang, dan semua General Manager berada di kelompok berbeda. Satu pertukaran sudah cukup: Chief of Staff pindah dari Cangar (5 orang) ke Jodipan (6 orang), dan seorang Sales & Marketing senior pindah ke Cangar. Hasilnya Corporate ada di Jodipan, Paralayang, dan Tugu (semuanya 6 orang), GM tetap di Rome Beauty dan Cwie Mie, dan ukuran semua kelompok tidak berubah. Biaya terbobot naik 11,9 (6,97 persen) untuk 60 orang. Kalau pembagian dijalankan ulang, aturan ini ikut: kunci pasangan yang diminta sekelompok, tempatkan Corporate di kelompok berisi 6 dan di kelompok berbeda, dan pisahkan semua GM.

## Aturan terbaru (16 Des 2026, sore): semua Corporate di kelompok 6, dua orang dipisah

Aturan ini menggantikan "dua orang harus sekelompok" (15 Des) dan bagian "Corporate di kelompok berbeda" di atas. Ketiga peserta Corporate ditempatkan di kelompok 6 (Jodipan) karena kemungkinan banyak tidak ikut kegiatan kelompok. Dua orang yang dulu diminta sekelompok kini harus di kelompok berbeda dan tidak di kelompok 6; alasannya sengaja tidak dicatat. GM tetap terpisah, ukuran kelompok tetap, Intern tetap di luar. Mesin diberi aturan itu (hasil hitung penuh 4.420 susunan dengan paling banyak enam orang pindah): tiga pertukaran satu lawan satu, biaya terbobot 183,2 menjadi 223,4 dan skor keadilan 82,7 menjadi 62,6 untuk 60 orang. Kenaikannya akibat langsung mengumpulkan tiga pimpinan di satu kelompok (senior, level, department, dan division paling terdampak), bukan kelemahan pemilihan. Kalau pembagian dijalankan ulang, pakai 60 orang dan kunci aturan ini. Excel `alasan-penempatan-wam-2026.xlsx` (khusus panitia, tidak di repo) menjelaskan penempatan tiap orang berdasarkan data.

## Aturan terbaru (16 Des 2026, malam): CEO dan Managing Director dipisah, label department

Aturan ini menggantikan "semua Corporate di kelompok 6". Department mengikuti Excel HR (keputusan pemilik): dengan Excel itu "Corporate" hanya CEO dan Managing Director, sedangkan Chief of Staff dan dua orang lain berdepartemen Executive Office (EO) dan harus di tiga kelompok berbeda serta tidak di kelompok 6. CEO dan Managing Director harus di kelompok berbeda: Managing Director tetap di kelompok 6 (Jodipan), CEO pindah ke kelompok 7 (Paralayang) lewat satu pertukaran satu lawan satu dengan seorang staf Accounting (ukuran tetap). Pertukaran dihitung dengan `evaluateGroups` (bobot bawaan, 60 orang): biaya terbobot 207,8 menjadi 187,9 dan skor keadilan 64,4 menjadi 77,2. Chief of Staff sebelumnya sudah ditukar ke Tugu (kelompok 10). Label tampilan sebelas orang yang di basis data masih "Human Resources & General Affair": HRGA satu orang (manajer), HR dua orang, General Affair (GA) satu orang, Daily Worker (DW) tujuh orang; label ini dipakai sebagai department berbeda dalam hitungan dan di semua daftar. Basis data aplikasi belum diubah untuk department, dan itu pekerjaan HR di Admin Data karyawan. Susunan akhir: ukuran 5,5,5,6,5,6,6,6,5,6,5; Executive Office di 4, 10, 11; GM di 2 dan 8; dua orang tertentu di 9 dan 10; Intern di luar.

## Batas

- Level jabatan diturunkan dari kata di jabatan (Chief, Director, General Manager = pimpinan; Head, Manager, Lead = senior; Intern = magang; Daily Worker = harian; selain itu madya, termasuk koordinator). Pemilik perlu memeriksa pemetaannya.
- Data kamar kosong saat dibuat, jadi aturan sekamar belum diuji pada data nyata (hanya pada data sintetis).
- Skor menilai komposisi, bukan kecocokan antarpribadi. Tidak ada angka yang bisa menggantikan peninjauan pemilik.
