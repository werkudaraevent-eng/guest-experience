# Pembagi kelompok adil

Keputusan produk: `KONTRAK.md` nomor 48. Mesinnya modul murni `src/lib/main-wam/admin/group-balance.ts` (tes: `group-balance.test.ts`).
Belum ada layar Admin untuk menjalankannya. Hasilnya berupa usulan yang ditinjau pemilik, lalu dipasang lewat impor kelompok yang sudah ada.

## Cara kerja

- **Aturan keras**: tiap orang tepat satu kelompok, ukuran 4 atau 5 (selisih antar kelompok paling banyak satu), orang terkunci tetap di kelompoknya.
  Jumlah kelompok dihitung sendiri (paling sedikit kelompok yang membuat ukuran tidak melebihi 5; 69 orang menjadi 14 kelompok: 13 berisi 5 dan 1 berisi 4), atau diisi lewat `groupCount`.
- **Sasaran lunak**: jumlah penyimpangan berbobot, diperkecil. Tiap parameter dinilai per kelompok, jadi menukar dua orang cukup menghitung ulang dua kelompok.
- **Pencarian**: penugasan awal berimbang (diurutkan menurut level, dibagi bergantian maju dan mundur), lalu tukar dua orang atau pindahkan satu orang dari kelompok besar ke kecil
  dengan simulated annealing, beberapa percobaan awal, lalu perbaikan serakah sampai tak ada langkah tunggal yang membantu.
  Seed yang sama dengan data yang sama menghasilkan kelompok yang sama.
- **Laporan keadilan**: biaya total, skor keadilan 0–100, dan per parameter: hasil, rata-rata 1000 pembagian acak, batas terbaik bila parameter itu diutamakan sendirian,
  skor (0 = tidak lebih baik dari acak, 100 = sebaik batas itu), serta kelompok terburuknya. `facts` memuat hitungan yang mudah dibaca (pasangan sedepartment, kelompok dengan dua senior, dan seterusnya) bersama nilai acaknya.
- **Alternatif**: `proposeGroups(input, 3)` memberi usulan utama (biaya terkecil) dan tiga usulan dari seed berikutnya. `evaluateGroups` menilai pembagian yang sudah ada dengan laporan yang sama.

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
3. `groupsToPaste(main.groups, id => fullName(id))` menghasilkan tempelan `Kelompok / Nama kelompok / Nama karyawan / Koordinator` yang dibaca `parseGroupPaste`.
   Nama kelompok bawaan "Tim N" hanya nama kerja; ganti sebelum menempel.
4. Setelah pemilik setuju, tempel di Admin WAM → Main WAM → Kelompok → Impor. Pratinjau memeriksa baris demi baris sebelum menyimpan (disimpan lewat `importGroups`).

## Batas

- Level jabatan diturunkan dari kata di jabatan (Chief, Director, General Manager = pimpinan; Head, Manager, Lead = senior; Intern = magang; Daily Worker = harian; selain itu madya, termasuk koordinator). Pemilik perlu memeriksa pemetaannya.
- Data kamar kosong saat dibuat, jadi aturan sekamar belum diuji pada data nyata (hanya pada data sintetis).
- Skor menilai komposisi, bukan kecocokan antarpribadi. Tidak ada angka yang bisa menggantikan peninjauan pemilik.
