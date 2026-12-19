# Data dummy WAM 2026 (wam2026-ui)

Satu-satunya sumber data untuk semua layar. Fiktif, tidak ada yang disimpan. Sumber angka: dokumen FigCraft
`wam-2026-ui-baru` (batch 9ai, salinan `app-fondasi\desain.figcraft`). Nama orang: TABEL TOKOH 9ai-b, bukan nama asli.
Halaman 35, 36, 37 tidak dipakai.

Impor dari `@/components/wam2026-ui/data` (index.ts mengekspor semua berkas).

## Berkas

| Berkas | Isi | Ekspor utama |
|---|---|---|
| types.ts | Tipe inti | `Peran`, `KeadaanHari`, `Sesi`, `Orang`, `Kelompok` |
| agenda.ts | Event, tab hari, 36 sesi, ceklis | `EVENT`, `HARI`, `SESI`, `sesiHari`, `cariSesi`, `CEKLIS_*` |
| orang.ts | 6 kelompok, 60 peserta, BOD, intern, fotografer, panitia | `KELOMPOK`, `PESERTA`, `SEMUA_ORANG`, `PANITIA`, `cariOrang`, `anggotaKelompok` |
| keadaan.ts | Pemilih keadaan dari peran dan keadaan hari | `statusSesi`, `sesiSekarang`, `sesiBerikutnya`, `sorotanBeranda`, `progresSesi`, `sapaan`, `labelHari`, `DAFTAR_PERAN`, `DAFTAR_KEADAAN` |
| rani.ts | Persona Rani: angka Beranda, kamar, perjalanan, Kelompokku | `RANI_PROFIL`, `RANI_ANGKA`, `RANI_KAMAR`, `RANI_PERJALANAN` |
| misi.ts | 13 misi kelompok, 6 misi mandiri, status, antrean | `MISI_KELOMPOK`, `MISI_MANDIRI`, `STATUS_MISI_PARALAYANG`, `PERINGKAT_MISI`, `ATURAN_MAIN` |
| saya.ts | Menu Saya per peran, notifikasi, pengaturan, bantuan | `MENU_SAYA`, `NOTIFIKASI`, `PENGATURAN`, `KONTAK`, `PANDUAN`, `BANTUAN` |
| momen.ts | Pos Momen, reaksi, komentar, Mozaik | `POS_MOMEN`, `URUTAN_TIMELINE`, `URUTAN_INSTAN`, `MOZAIK`, `TAHAP_MOZAIK` |
| karbon.ts | Jejak karbon peserta dan dasbor | `KARBON_RANI`, `UBIN_RANI`, `DASBOR_KARBON`, `FAKTOR_EMISI`, `ROMBONGAN` |
| batu.ts | Kondisi Batu dan Peta sekitar hotel | `KONDISI_BATU`, `TEMPAT`, `KATEGORI_TEMPAT`, `PETA` |
| game*.ts | Guess the Spot, Night Bingo, Karaoke, Wahana, Vote, Kuis | `GAME`, `*_INFO`, `*_LAYAR`, `*_SKOR_KELOMPOK` |
| klasemen.ts | Klasemen, Award Night, poin WLM | `KLASEMEN_FINAL`, `TAHAP_AWARD_NIGHT`, `RINCIAN_WLM_RANI` |
| wrapped.ts | 12 kartu Wrapped Rani | `WRAPPED_RANI` |
| peran.ts | Panitia, Intern, BOD, Fotografer, Admin | `MENU_SAMPING_ADMIN`, `RINGKASAN_ADMIN`, `TUGAS_INTERN` |

## Angka kunci (diuji di *.test.ts)

| Data | Angka |
|---|---|
| Peserta | 60 = 6 kelompok x 10. Plus BOD Pak Surya, 2 intern, 3 fotografer |
| Kelompok | 1 Paralayang #CC3206 bulat, 2 Jodipan #1551A0 kotak, 3 Tugu #9A273D lengkung, 4 Kayutangan #1B6E45 bulat, 5 Cangar #975700 kotak, 6 Coban Rondo #DD1A7E lengkung |
| Agenda | H-3 1 sesi, Hari 1 13, Hari 2 7, Hari 3 8, Hari 4 7. Jam demo: H-3 08.20, Hari 1 10.20, Hari 2 08.20, Hari 3 10.45, Hari 4 07.20 |
| Cuaca per hari | H1 hujan ringan 18 sampai 19°C 90%; H2 berawan hujan sore 18 sampai 24°C 70%; H3 berawan 40%; H4 cerah 10% |
| Beranda Rani (Hari 2) | Misi 320 poin kelompok, 4 dari 13 selesai, misi mandirimu 90. Jejak karbon 129 kg CO₂e: Kamar 73%, Perjalanan 9%, Makan 18% |
| Misi Paralayang | 320 = 150 + 90 + 50 + 30 (4 berhasil). Belum 7 (+400), menunggu 2 (+80). Misi mandiri Rani 2 dari 6 |
| Mozaik | 842 dari 1.200 foto, 60 peserta, 8 fotomu |
| Momen | Foto Rani 24 reaksi (suka 12, tepuk 6, api 4, senyum 2), 12 komentar |
| Karbon dasbor | total 7,8 t, rata-rata 130 kg; isian 48 lalu 49 dari 60; rombongan 360 km pp, 4 berangkat sendiri |
| Guess the Spot | Rani 456 (406 + bonus 50); Paralayang 7 dari 9 sudah main |
| Night Bingo | 4 dari 16 kotak sah, 1 garis, 750 poin; 38 kotak sah malam ini |
| Karaoke | 41 dari 50 penonton menilai; 288 suara = 276 penonton + 12 BOD |
| Wahana | Paralayang 413 = 338 (3.380 / 10) + 75 bonus jelajah; 17 wahana sah |
| Klasemen final | Tugu 4.170, Coban Rondo 3.934, Paralayang 3.859, Jodipan 3.480, Kayutangan 3.410, Cangar 3.324 (Spot + Bingo + Karaoke + Wahana + Misi) |
| WLM Rani | 1.420 + 2.520 / 10 = +1.672 poin WLM |
| Wrapped | Rani 8 foto, hadir 14 dari 16, undangan 017 / 060 |

## Pemilih keadaan

Status sesi: `selesai` bila jam selesai <= jam demo; `berlangsung` bila mulai <= jam demo < selesai; `berikutnya`
= sesi pertama sesudah jam demo; sisanya `mendatang`. Sesi tanpa jam selesai berakhir saat sesi berikutnya mulai.
Kartu Akan datang di Beranda memilih game berikutnya hari itu (frame 613: Night Bingo 19.30).

## Pertentangan desain yang sudah diputuskan

- Klasemen BOD 15.10: catatan lama 3.920 / 3.774 / 3.704, desain 84616 dan 79596 memakai 4.170 / 3.934 / 3.859. Ikut desain.
- Urutan game ikut keputusan 17 Des: Game 1 Guess the Spot, Game 2 Night Bingo, Game 3 Karaoke Battle, Game 4 Wahana
  (klasemen.ts, TAHAP_AWARD_NIGHT, Award Night peserta, finalisasi, rapor). Frame 83525 masih menulis sebaliknya.
- Poin misi tersedia: 06 menulis +480, 19 menulis +400. Dipakai +400.
- Nama di desain yang bukan tokoh 9ai-b dipetakan ke tokoh: Pak Hendra jadi Pak Surya (BOD), Tika jadi Maya, fotografer Maya Anindita dan Dimas Arsana jadi Lina dan Arif.
- Beberapa frame menulis kelompok atau departemen orang berbeda dengan TABEL TOKOH (Bagas, Nanda, Laras, Yoga, dan lain). Data ikut orang.ts; teks yang tertulis di desain disimpan apa adanya bila memang bagian layar.
- Wahana: chip sah di P03 hanya 15, hitungan per anggota 17. Ditambah 2 supaya 3.380 / 338 cocok.
- Cuaca Hari 1: halaman 12 menulis 18 sampai 25°C, agenda 08 menulis 18 sampai 19°C. Agenda ikut 08.
- Progres kartu Sedang berlangsung dihitung dari jam (08.20 dari 08.00 sampai 12.00 = 8%); gambar desain 613 kira-kira 33%.
- Halaman 17 Seru tidak ada di salinan desain.
- Keadaan demo "Sebelum acara" (id `h-3`): Beranda menulis "21 hari lagi" persis frame 7672 (`HARI_LAGI_SEBELUM_ACARA`),
  tidak dihitung dari tab H-3 di Agenda.
