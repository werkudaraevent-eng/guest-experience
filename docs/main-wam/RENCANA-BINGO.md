# Game Bingo kelompok (catatan rencana, belum dikerjakan)

Dicatat 9 Des 2026 atas permintaan pemilik ("kita simpan dulu"). Ini ide, bukan keputusan; belum ada yang dibangun.

## Gagasan pemilik

- Game **Bingo seperti tic-tac-toe**, dimainkan **per kelompok (4–5 orang)**.
- Di aplikasi, tiap peserta **sudah ditentukan kelompoknya**.
- **Teman sekamar berbeda dari kelompok**: satu kamar berisi 2 orang. Jadi aplikasi punya dua pasangan data yang
  terpisah: kelompok (4–5 orang) dan teman sekamar (2 orang).

## Yang sudah ada di aplikasi (bisa dipakai)

- Kelompok: tabel `mw_groups` dan `mw_group_members` (kelompok, koordinator, nomor, nama), tampil di Saya setelah
  kelompok diterbitkan (`groupsPublished`).
- Teman sekamar: pairing HR lewat kuesioner (`cq_stay_rooms`), tampil di Saya → Kamar.
- Misi dan Mozaik sudah punya pola unggah foto, tag orang, dan peninjauan, yang bisa dipakai ulang untuk bukti kotak.

## Dari deck 25 Nov (ACUAN_DECK_WAM_25NOV.md, bagian 4 Day 2 dan bagian 9)

- BINGO di BNS (Day 2 malam): QR di 16 wahana, halaman misi per QR (teka-teki, misi foto, atau naik bersama), unggah
  bukti foto atau video, kartu BINGO per tim, live scoreboard, konfirmasi game master, tiga pemenang (garis pertama,
  kartu penuh pertama, foto terbaik).
- Belum jelas: catatan s.65 menyebut QR berupa halaman statis tanpa login; pembagian kelompok bisa lewat MBTI (s.59)
  atau campur lintas unit (s.64); ukuran tim 6 orang di deck vs 4–5 orang dari pemilik; jumlah peserta 60 vs 118.
- Catatan: QR peserta untuk absen sudah dimatikan (KONTRAK 41), tetapi QR wahana untuk Bingo adalah hal berbeda.

## Pertanyaan yang perlu dijawab nanti

1. Papan 3×3 seperti tic-tac-toe, atau 4×4 (16 wahana)? Siapa yang menandai kotak: peserta (unggah bukti) atau game master?
2. Menang = satu garis, kartu penuh, atau keduanya? Satu kartu per kelompok, atau kelompok saling berebut kotak (mirip tic-tac-toe lawan kelompok lain)?
3. Bukti: foto/video lewat kamera langsung seperti Misi? Siapa yang mengonfirmasi?
4. Papan skor langsung untuk layar besar (halaman layar tancap seperti Kuis live?).
5. Siapa yang menentukan kelompok dan kapan diterbitkan (alat panitia untuk membagi kelompok)?
6. Pendamping data: kelompok vs teman sekamar harus jelas di Saya (dua kartu terpisah).

## Langkah berikutnya

Rancang prototipe dulu (kartu kelompok di Saya, papan Bingo, unggah bukti, papan skor, alat panitia membagi kelompok dan
konfirmasi), lalu bangun di aplikasi, seperti pola kerja lain.
