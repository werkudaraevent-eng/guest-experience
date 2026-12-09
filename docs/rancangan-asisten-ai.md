# Asisten AI: kunci API dan effort (9 Des 2026)

## Untuk apa

Super admin memasukkan kunci API dari OpenAI, Claude (Anthropic), Gemini (Google), dan satu slot
**Lainnya** yang kompatibel OpenAI (mis. OpenRouter, DeepSeek, Groq). Untuk tiap penyedia, admin memilih
model dan effort. Kunci ini dipakai asisten AI yang nanti membaca foto, misalnya bukti langkah di WLM atau
foto misi di Main WAM (`src/lib/server/main-wam/misi/verifier.ts` sudah menyediakan colokannya), atau
mengerjakan tugas lain. Prompt sistem tiap tugas ditanam di kode oleh tim, tidak diketik admin, supaya
jawabannya pas dan pemakaiannya hemat.

## Keputusan pemilik

- Effort diatur **per penyedia**. Satu penyedia **aktif**, sisanya menjadi **cadangan** sesuai urutan dan
  dipakai bila yang aktif gagal (kuota habis, server down, waktu habis).
- Penyedia: OpenAI, Claude, Gemini, dan Lainnya (dengan alamat API sendiri).
- Pustaka: **Vercel AI SDK v7** (`ai`, `@ai-sdk/openai`, `@ai-sdk/anthropic`, `@ai-sdk/google`,
  `@ai-sdk/openai-compatible`). Gratis (Apache-2.0), hanya jalan di server, dan tanpa perantara: foto dan
  data langsung terkirim ke penyedia.

## Pendekatan yang ditimbang

| Cara | Untung | Rugi |
|---|---|---|
| SDK resmi tiap penyedia | Semua fitur lengkap | 3 pustaka; istilah effort yang berbeda-beda harus dirawat sendiri |
| **Vercel AI SDK (dipilih)** | Satu cara panggil; pengaturan `reasoning` diterjemahkan sendiri ke effort tiap penyedia; bisa kirim foto | 5 paket kecil |
| Panggil langsung (fetch) | Tanpa pustaka | Bentuk API tiap penyedia dirawat sendiri, gampang rusak |
| OpenRouter (layanan) | Satu kunci untuk semua, ada model gratis | Perantara: data lewat pihak ketiga, potongan saat beli kredit, kunci tiap platform tidak dipakai |

## Bukan tujuan (sekarang)

- Belum ada tugas yang memakai asisten. Prompt sistem dan tugas pertama menyusul.
- Tidak ada chat bebas untuk karyawan atau admin.
- Tidak ada catatan biaya atau token per panggilan (bisa menyusul).
- Effort per tugas belum bisa diatur dari admin. Sebuah tugas boleh menimpa effort lewat kode.

## Yang tidak boleh terjadi

- **Kunci bocor.** Kunci tidak pernah dikirim ke peramban, tidak tercatat di log, dan tidak ada di kode
  atau repo. Layar hanya menampilkan `••••abcd`.
- **Asisten yang gagal menghentikan alur.** Bila semua penyedia gagal, hasilnya "tidak bisa", lalu pemanggil
  yang memutuskan (misalnya foto menunggu dicek manusia). Asisten tidak pernah menyetujui atau menolak
  sendiri karena galat.

## Penyimpanan

- Tabel baru `ai_providers`, migrasi `supabase/migrations/journey/202612090002_ai_providers.sql`, dijalankan
  pemilik. Satu baris per penyedia dengan kolom:
  - `provider`: `openai` | `anthropic` | `google` | `compatible`
  - `api_key` (terenkripsi), `key_hint` (4 karakter terakhir), `model`, `effort`
  - `base_url` dan `label` (khusus Lainnya)
  - `enabled`, `priority`
  - `tested_at`, `test_ok`, `test_note`, `updated_at`

  RLS menyala dan hanya `service_role` yang bisa membaca atau menulis.
- Enkripsinya AES-256-GCM, sama seperti token Strava. Kunci enkripsi diturunkan (HKDF) dari
  `AI_KEYS_SECRET` bila ada, dan bila tidak ada dari `ADMIN_SESSION_SECRET`, jadi tidak perlu mengisi env
  baru. Bila rahasia server berganti, kunci lama tidak terbaca dan halaman meminta kunci dimasukkan ulang.
- Sebelum migrasi dijalankan, halaman tetap tampil dengan pesan "menunggu migrasi", bukan error.

## Effort

| Di admin | `reasoning` AI SDK | Cocok untuk |
|---|---|---|
| Langsung | `none` | Membaca angka atau teks yang jelas. Paling cepat dan murah |
| **Hemat** (bawaan) | `low` | Kebanyakan cek foto |
| Seimbang | `medium` | Foto yang perlu dinilai |
| Teliti | `high` | Kasus sulit. Paling lambat dan mahal |

Model yang tidak mendukung nilai yang dipilih memakai nilai terdekat ke bawah (aturan AI SDK).

## Halaman: Super admin → Integrasi → Asisten AI

```
Asisten AI
Kunci penyedia AI untuk asisten yang membaca foto dan tugas lain.

┌ 1  Claude (Anthropic)                  Aktif · Tes berhasil 9 Des ┐
│ Kunci API   ••••abcd                              [Ganti]  [⋯]   │
│ Model       [ pilih dari daftar penyedia        ▾ ]  ↻           │
│ Effort      ( Langsung ) ( Hemat ) ( Seimbang ) ( Teliti )        │
│ [Tes]                                    ↑ ↓   Nyala ◉   [Simpan] │
└───────────────────────────────────────────────────────────────────┘
┌ 2  Gemini (Google)                                     Cadangan   ┐ …
┌ 3  OpenAI                                          Belum ada kunci┐ …
┌ 4  Lainnya (kompatibel OpenAI): Nama, Alamat API (https)          ┐ …
```

- **Kunci** diisi lewat kolom sandi yang hanya bisa ditulis. Setelah disimpan, yang tampil hanya
  `••••abcd`. **Ganti** membuka kolomnya lagi. **Hapus kunci** ada di menu ⋯ dan selalu dikonfirmasi.
- **Model** dipilih dari daftar yang diambil langsung dari penyedia memakai kunci tersimpan (ada tombol
  muat ulang). Bila daftar gagal dimuat, model bisa diketik manual.
- **Tes** mengirim satu permintaan kecil ke model dan effort yang terpilih, lalu menampilkan berhasil atau
  gagal beserta lama jawabannya. Hasil tes terakhir disimpan.
- **Urutan**: penyedia aktif adalah yang paling atas, menyala, dan sudah punya kunci dan model. Urutan
  diubah dengan ↑ ↓. Sisanya menjadi cadangan sesuai urutan.

## Server

- `src/lib/server/ai/`:
  - `store.ts`: membaca, menyimpan, dan mengenkripsi kunci.
  - `providers.ts`: membuat model AI SDK dari baris tabel, dan mengambil daftar model dari penyedia.
  - `assistant.ts`: `askAssistant({ system, prompt, images?, effort?, maxOutputTokens?, timeoutMs? })`.
    Fungsi ini mencoba penyedia aktif lalu cadangan, dan mengembalikan
    `{ ok: true, text, provider, model, ms }` atau `{ ok: false, errors }`.
- Tugas yang menyusul ditaruh di `src/lib/server/ai/tugas/<nama>.ts`, berisi prompt sistem, bentuk jawaban
  (JSON terstruktur dengan zod), dan effort bawaan.
- API (khusus super admin):
  - `GET` dan `PUT /api/admin/ai`
  - `POST /api/admin/ai/test`
  - `GET /api/admin/ai/models?provider=`
- Alamat API untuk Lainnya wajib https dan bukan alamat lokal atau privat, untuk mencegah server dipakai
  memanggil jaringan dalam.

## Tes

- **Unit:**
  - enkripsi bolak-balik
  - urutan dan cadangan (dengan penyedia palsu)
  - pemetaan effort
  - validasi alamat API
  - jawaban GET tidak pernah memuat kunci
- **DOM:** simpan kunci lalu yang tampil hanya hint; tes; ganti urutan; hapus kunci dengan konfirmasi.

## Tugas pertama: baca bukti WLM, dan uji bacanya (9 Des 2026)

- `src/lib/ai/bukti.ts` berisi prompt sistem, bentuk jawaban JSON (nilai, yakin, kutipan per kolom), pembacaan angka Indonesia, dan pemeriksaan aturan. Aturannya: tanggal di masa program dan tidak di masa depan, batas angka, dan kode kegiatan harus ada di katalog.
- `src/lib/server/ai/tugas/baca-bukti.ts` mengecilkan foto (maks. 3, 1600 px, JPEG) lalu membacanya. Bila jawaban bukan JSON, ada nilai yang ditolak aturan, atau ada nilai yang ragu, foto dibaca sekali lagi dengan effort Teliti di penyedia yang sama. Tidak ada yang disimpan.
- Super admin → Asisten AI → **Uji baca foto bukti WLM** mengambil acak 10/20/30 aktivitas yang sudah diperiksa dan disetujui, yang punya foto sendiri dan bukan poin tetap.
  - Alat ini membaca aktivitas satu per satu, dengan penyedia dan effort yang bisa dipilih.
  - Hasilnya dibandingkan dengan yang tercatat. Toleransinya: kalori ±2 atau 2%, durasi ±1 menit, langkah ±10 atau 0,5%.
  - Bila dicentang, pembaca lama (Tesseract) juga dijalankan di peramban sebagai pembanding.
  - Yang ditampilkan: persen cocok per kolom, plus yang meleset beserta fotonya. Tanpa nama karyawan, dan tidak ada data yang diubah.
- Isi otomatis di Catat menunggu hasil uji yang cukup baik.
