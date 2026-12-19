# Serah terima WAM 2026 (keadaan 19 Des 2026)

Untuk siapa pun (orang atau asisten di harness mana pun) yang melanjutkan pekerjaan aplikasi WAM 2026.
Baca dokumen ini sampai habis sebelum mengubah apa pun, lalu baca `AGENTS.md`, `docs/aturan-wam.md`,
dan `docs/main-wam/KONTRAK.md`.

Repo ini **publik**. Jangan menulis nama, email, MBTI, jabatan per orang, jawaban kuesioner, atau data
pribadi lain ke repo, tes, migrasi, atau dokumen ini.

---

## 1. Keadaan sekarang dalam satu layar

| Hal | Keadaan |
| --- | --- |
| Produksi (`main`) | `212816d4`: aplikasi WAM 2026 **lama** kembali melayani `/wam2026` (rilis 19 Des malam). |
| `dev` | Sama dengan `main`. |
| Aplikasi WAM 2026 lama | `src/app/wam/acara` + `src/components/main-wam` + `src/lib/main-wam`. Tersambung ke data nyata, login seperti WAM, mode `pra`/`uji`/`semua`, Mode demo dari Admin. **Ini aplikasi yang dipakai dan diperbarui.** |
| Aplikasi dummy (prototipe klik) | `src/components/wam2026-ui` + `src/app/dev-preview/wam2026-ui`. Semua desain FigCraft yang sudah fix, data contoh saja, tanpa backend. Terbuka di `/dev-preview/wam2026-ui` (noindex, tanpa login). **Dipakai sebagai acuan tampilan saat memperbarui aplikasi lama, bukan pengganti.** |
| Desain | FigCraft, dokumen "WAM 2026 · UI baru" (lihat §4). Batch terakhir: 9aj (Karaoke Battle). |

### Yang terjadi 19 Des (supaya tidak terulang)

1. Aplikasi dummy dirilis di `/dev-preview/wam2026-ui`.
2. Pemilik meminta dummy dipasang di `/wam2026`. Dikerjakan sebagai **pengganti** aplikasi lama (rewrite `/wam2026` ke dummy, panel demo terpisah), lalu dirilis (`a65035e0`).
3. Pemilik membatalkannya: maksudnya **memperbarui aplikasi lama**, bukan membuat aplikasi baru. Alur lama harus tetap:
   - form login sama dengan WAM (beda tema boleh);
   - akun penguji WAM 2026 otomatis masuk WAM 2026, yang lain kembali ke Pra WAM (mode `uji`);
   - data contoh lewat **Mode demo** yang diatur di Admin WAM 2026 → Pengaturan (bukan panel demo dummy);
   - data dan akun login yang sudah dirilis tetap dipakai, hanya isinya diperbarui.
4. `212816d4` membatalkan `a65035e0` (git revert, tanpa menulis ulang riwayat) dan dirilis.

**Pelajaran:** "pasang di X" untuk aplikasi yang sudah ada berarti perbarui isi aplikasi itu dengan alurnya.
Jangan membuat aplikasi baru lalu mengalihkan alamat. Bila ragu, tanya dulu.

---

## 2. Langkah berikutnya (rencana yang disepakati)

Pasang desain FigCraft yang sudah fix ke **aplikasi lama**, layar demi layar, dengan aplikasi dummy sebagai acuan tampilan.

1. Susun daftar layar: layar lama yang diganti tampilannya, layar baru yang ditambah, dan yang butuh data
   atau migrasi baru. Minta persetujuan pemilik atas daftar itu.
2. Tema dan fondasi dulu (warna A Krem, Montserrat + Source Sans 3, ikon, kartu), lewat tema aplikasi lama
   (`src/components/main-wam/theme`). Form login tetap milik WAM, hanya mengikuti tema.
3. Lalu per layar. Data nyata lewat pembaca server yang sudah ada. Bila tabel kosong dan Mode demo menyala,
   cadangan memakai `src/lib/main-wam/sample.ts` (KONTRAK §12). Data contoh baru (kelompok 6, misi, game)
   ditambahkan ke `sample.ts`, nama samaran saja.
4. Fitur yang belum ada backend-nya (game per tim, Misi Mandiri, Wrapped, Momen Timeline/Instan, jejak
   karbon peserta, dll.) butuh tabel atau kolom baru: tulis migrasinya, **pemilik yang menjalankan**.
5. Panel demo dummy (pemilih peran, hari) **tidak** dibawa ke aplikasi lama. Pemilihan peran memakai
   "Lihat sebagai" milik Mode demo.
6. Sesudah aplikasi lama selesai diperbarui, aplikasi dummy boleh dihapus (tanya pemilik dulu).

---

## 3. Keputusan pemilik yang berlaku (desain dan isi)

- **Acara:** "Shaping Tomorrow", 5 sampai 8 Jan 2027, Kota Batu. Berangkat dari Stasiun Tugu Yogyakarta.
- **Kelompok:** 6 kelompok × 10 orang. Urutan dan nama: 1 Paralayang, 2 Jodipan, 3 Tugu, 4 Kayutangan,
  5 Cangar, 6 Coban Rondo. Intern di luar kelompok. Pembagian memakai parameter peran (BOD, GM, HOD,
  Leader), departemen, dan kuesioner (MBTI belum dipakai). Susunan nyata ada di FigCraft halaman 35 dan
  **belum** ditulis ke database.
- **Nama acara malam:** "Gala" dan "Gala Dinner" menjadi **Award Night**, pukul 18.00.
- **Tab peserta:** Beranda, Agenda, Momen, Saya (tab Seru dihapus; lomba masuk Agenda).
- **Momen:** sakelar Timeline (bawaan) atau Instan, tanpa mode Galeri. Ada deskripsi foto dan komentar.
  Mozaik dibuka dari Galeri, memakai semua foto Momen, tulisan WAM 2026.
- **Misi:** tab Kelompok (bawaan) dan Mandiri. Poin misi dibagi 10 (30 sampai 150 per misi).
- **Poin akhir per orang** = poin pribadi + (bonus kelompok ÷ jumlah anggota). Klasemen disembunyikan
  sampai Award Night. Poin WLM hanya tampil di Wrapped; admin yang mengirim ke WLM.
- **Urutan game:** 1 Guess the Spot (di kereta, spot Batu), 2 Night Bingo, 3 Karaoke Battle, 4 Wahana.
- **Absen:** opsional per sesi, hanya di sesi tertentu (contoh: Pemaparan departemen).
- **Peran:** peserta, panitia, intern (bantu panitia, unggah foto, isi jejak karbon, lihat semua jadwal,
  tidak ikut game), BOD (lihat kuesioner, MBTI, peringkat, data penting), fotografer, admin.
- **Jejak karbon:** peserta melihat total dan bisa mengisi sendiri; panitia dan intern juga bisa mengisi.
- **Cuaca:** di dalam kereta tanpa data BMKG.
- **Teks UI:** tanpa em dash, en dash, tanda seru, elipsis, emoji, dan teks terpotong.
  Empty state memakai ikon garis sesuai konteks dalam lingkaran krem.

Rincian lengkap per batch ada di catatan sesi (§6) dan `LOG.md` FigCraft (§4).

### Yang masih menunggu keputusan pemilik

- Jadwal Karaoke Battle (19.30/19.50/20.10) bentrok dengan Night Bingo 19.30; Agenda masih menulis Karaoke 21.30 sampai 22.30.
- Tempat memilih 2 BOD juri Karaoke belum ada.
- Night Bingo (Batu Night Spectacular), Stasiun Tugu, dan Kota Malang belum punya titik di peta.
- Kuis menampilkan peringkat sebelum Award Night (bertentangan dengan aturan klasemen disembunyikan).
- Angka Wrapped pribadi belum konsisten di beberapa layar.

---

## 4. Desain (FigCraft)

- Berkas hidup: `C:\Users\asus\Documents\ArtCraft\Agents\FigCraft\wam-2026-ui-baru.figcraft`.
  Salinan identik: `D:\projects\events\2027-01-werkudara-wam\aplikasi\figcraft\wam-2026-ui-baru.figcraft`.
- Riwayat perubahan: `D:\projects\events\2027-01-werkudara-wam\aplikasi\figcraft\LOG.md` (sampai Update 82, batch 9aj).
- Daftar isi layar: `...\aplikasi\figcraft\konten\daftar-isi-aplikasi-wam-2026.md`.
- Ekspor PNG per frame: `C:\Users\asus\Documents\ArtCraft\Agents\FigCraft\app-desain\`.
- Aturan FigCraft:
  - satu penulis saja ke berkas hidup;
  - buat cadangan sebelum tiap batch, jangan hapus cadangan;
  - jangan Save dari aplikasi FigCraft;
  - jangan hapus KARTU TOKOH;
  - halaman 35 "Kelompok real" berisi **data peserta nyata**: jangan salin isinya ke mana pun, hanya angka ringkas;
  - halaman 36 dan 37 jangan dibuka.

---

## 5. Cara kerja, push, dan rilis

### Branch dan tempat kerja

- Remote: `guest-experience` (GitHub `werkudaraevent-eng/guest-experience`).
- Checkout bersama `D:\projects\produk\guest-experience` dipakai banyak sesi. Kerjakan di worktree sendiri
  (`.claude/worktrees/<nama>`). Saat commit, stage hanya berkas sendiri di perintah commit itu juga.
  Jangan `git stash`, jangan pindah branch di checkout bersama, jangan `git worktree remove --force`,
  dan jangan membuat junction `node_modules` di worktree sementara.
- Worktree terakhir sesi ini: `.claude/worktrees/wam2026-ui` (branch `feat/wam2026-ui`).

### Uji sebelum push

- Tanpa dev server lokal, tanpa build berulang. Vercel yang membangun.
- Cukup: `npx tsc --noEmit -p .`, `npx eslint <folder> --quiet`, `npx vitest run <folder terkait>`.
- Jangan `npm run build` saat `next dev` jalan di checkout yang sama.

### Push

- Selesai dan lolos uji: commit, rebase ke `guest-experience/dev`, lalu `git push guest-experience HEAD:dev`.
  **Jangan push ke `main`.**
- Format commit: `AGENTS.md` → Format commit.

### Rilis (hanya bila pesan pemilik berisi kata "rilis")

1. `REMOTE=guest-experience npm run rilis -- --ya`
   - Mengecek tipe, lint, semua tes, dan `next build` di salinan bersih `dev`, lalu `dev` → `main`
     (fast-forward).
   - Bila ada satu tes lama yang gagal dan bukan dari rilis itu (contoh: tes admin Kelompok yang kadang
     gagal saat komputer sibuk), ulangi tes itu sendiri dulu. Bila lolos, jalankan lagi dengan
     `--tes-boleh-gagal`, dan sebutkan di laporan.
2. Vercel tidak selalu membangun `main` otomatis. Cek dasbor Vercel 5 menit sesudah push.
   - Bila belum ada build, picu deploy produksi manual dari `main` pada commit itu: proyek
     `guest-experience`, target `production`.
   - Pemicu manual juga butuh persetujuan pemilik.
3. Verifikasi di https://journey.werkudara.group: kode jawaban alamat penting, dan pengunjung tanpa
   login diarahkan ke login. Halaman sesudah login diperiksa pemilik; yang tidak sempat diperiksa
   disebut "belum diverifikasi".
4. Untuk membatalkan rilis, pakai `git revert <commit>` di `dev`, lalu rilis lagi. Jangan force-push.

### Database dan migrasi

- Supabase produksi: **baca saja** untuk asisten. Tidak menulis data produksi tanpa persetujuan eksplisit.
- Migrasi baru di `supabase/migrations/<aplikasi>/`, nomor unik di semua folder
  (`supabase/migrations/README.md`). **Pemilik yang menjalankan migrasi.**

---

## 6. Peta berkas dan catatan

| Apa | Di mana |
| --- | --- |
| Aturan kerja repo | `AGENTS.md` |
| Aturan WAM (rilis, data, privasi, tampilan) | `docs/aturan-wam.md` |
| Kontrak aplikasi WAM 2026 lama (rute, mode, gate, data, Mode demo §12) | `docs/main-wam/KONTRAK.md` |
| Rencana fitur | `docs/main-wam/RENCANA-*.md`, `KELOMPOK.md`, `PETA.md`, `KIT.md` |
| Panduan agen aplikasi dummy | `src/components/wam2026-ui/PANDUAN-AGEN.md` |
| Catatan batch desain, permintaan pemilik, hasil PM | `C:\Users\asus\AppData\Roaming\Claude\side-session-notes\local_81b4260d-790a-4206-9ab8-f39a7c64da32\` (`PERMINTAAN-*.md`, `HASIL-*.md`, `APP-STATUS.md`, `PM-APLIKASI-TEMUAN.md`, `KARAOKE-BATTLE-FINAL.md`, `NIGHT-BINGO-FINAL.md`, `GUESS-THE-SPOT-FINAL.md`) |
| Fakta acara bersama (deck, KV) | `D:\projects\events\2027-01-werkudara-wam\bahan\ACUAN_DECK_WAM_25NOV.md` |
| Second brain (keputusan lintas project) | `D:\projects\brain\` (`keputusan.md`, `projects/index.md`) |
| Ingatan asisten Claude untuk repo ini | `C:\Users\asus\.claude\projects\D--projects-produk-guest-experience\memory\MEMORY.md` |

---

## 7. Aturan kerja pemilik (ringkas)

- Jawaban singkat, bahasa Indonesia.
- Dua kali gagal dengan cara yang sama: berhenti, laporkan pesan galatnya, tanya.
- Jangan menebak data yang dipegang pemilik (ID, nama, angka, pilihan desain): tanya.
- Desain dulu di FigCraft. Bangun di aplikasi hanya sesudah pemilik bilang desainnya fix.
- Untuk pekerjaan visual, pakai skill desain (design-taste-frontend, awesome-design-md, ui-ux-pro-max)
  dan antislop untuk UI dan teks.
- Aplikasi harus terasa seperti aplikasi HP: tanpa muat ulang penuh per klik, skeleton per bagian, sheet.
- Lapor apa adanya: yang gagal, dilewati, atau belum diuji disebut jelas.
