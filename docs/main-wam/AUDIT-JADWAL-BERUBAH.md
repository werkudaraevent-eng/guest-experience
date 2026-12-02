# Audit: jadwal berubah saat acara berjalan (2 Des 2026)

Pertanyaan pemilik: apakah aplikasi fleksibel kalau jadwal berubah, panitia bisa mengubah saat itu juga, dan peserta
dapat notifikasi. Diperiksa lewat kode dan tes (belum ada HP nyata, belum ada push nyata: lihat "Tidak bisa diverifikasi").

Vonis: **OK** = benar dan dites. **Diperbaiki** = celah ditemukan, sudah ditutup di sesi ini dengan tes. **Celah** = belum,
butuh keputusan atau migrasi (rekomendasi di bawah). **Risiko** = jalan, tapi ada syaratnya.

## Ringkasan

| # | Hal | Vonis |
|---|---|---|
| 1 | Tautan notifikasi ditolak aturan basis data (`/wam2026` vs `/wam/acara`) | **Celah KRITIS (butuh migrasi)** |
| 2 | Simpan aman: versi, dua orang menyunting bersamaan | OK (panitia), Risiko kecil (admin) |
| 3 | Isi notifikasi: jam lama → baru, tempat, tag | Diperbaiki |
| 4 | Penerima: semua orang acara | Celah (tidak ada audiens per sesi) |
| 5 | Jam tenang, push, klik push membuka sesi | OK (bergantung #1) |
| 6 | Aplikasi yang sedang terbuka tahu ada perubahan | Diperbaiki (maks ±35 detik) |
| 7 | Beranda, Agenda, Detail sesi, "Sampai jumpa besok" | OK, dites matriks |
| 8 | Jendela absen dan tablet wajah | OK di server, Diperbaiki di layar tablet |
| 9 | Kartu Berangkat dan hitung mundur (tabel `mw_trips`) | Diperbaiki (Rundown live), Celah (admin) |
| 10 | Offline / data basi | OK dengan catatan |
| 11 | Kasus tepi (lewat tengah malam, hari lain, batal saat berjalan, tumpang tindih, mundur ke sebelum sekarang, hari kosong, WIB) | OK, dites |
| 12 | Teks notifikasi dalam bahasa Inggris | Celah (Indonesia saja, sengaja di KONTRAK §6) |
| 13 | Pengingat otomatis | Tidak ada (tidak ada cron), tak ada yang basi |

## 1. Tautan notifikasi vs aturan basis data (KRITIS)

`mw_notes.link` punya aturan `check (link = '' or link ~ '^/wam/acara($|[/?#])')`
(`supabase/migrations/wam-2026/202611200001_main_wam_settings_rundown.sql:243`, juga di
`D:\projects\events\2027-01-werkudara-wam\main-wam-migrasi-semua.sql:246`). Sejak 21 Nov alamat aplikasi `/wam2026`
(`MAIN_WAM_PATH`, `src/lib/routes.ts:502`) dan semua tautan notifikasi ditulis dengan awalan itu
(`mainWamPath.session(id)` = `/wam2026/agenda/<id>`). Tidak ada migrasi lanjutan yang melonggarkan aturan itu (dicari di
semua folder `supabase/` dan SQL pemilik).

Akibatnya, **jika migrasi 202611200001 sudah dijalankan seperti isi berkasnya**, `INSERT` ke `mw_notes` ditolak
(`src/lib/server/main-wam/notes.ts:105-109`): `sendMainWamNote` menghapus pengumumannya dan melempar galat. Untuk jadwal
berubah: panitia melihat toast "Kabar belum terkirim" (`rundown.ts` menelan galatnya), admin mendapat `recipients = 0`;
peserta **tidak menerima lonceng maupun push**. Hal yang sama berlaku untuk semua notifikasi Main WAM yang punya tautan
(absen, momen, kuis, misi, kamar, pengumuman bertautan). Saya tidak bisa membaca basis data nyata, jadi **mohon pemilik
memeriksa**: `select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.mw_notes'::regclass;`

Rekomendasi (butuh migrasi baru, tidak saya buat; nomor unik di semua folder, folder `wam-2026`):

```sql
alter table public.mw_notes drop constraint if exists mw_notes_link_check;
alter table public.mw_notes add constraint mw_notes_link_check
  check (link = '' or link ~ '^/wam(2026|/acara)($|[/?#])');
```

Tes penjaga: `src/lib/server/main-wam/peserta/version.test.ts` (blok terakhir, `it.fails`). Tes itu lulus selama aturan masih
salah, dan berubah merah begitu migrasi pelonggar ada di folder: saat itu hapus `.fails`.
Pesan untuk PM: ini mempengaruhi agen lain (pengumuman, kuis, misi), bukan hanya jadwal.

## 2. Simpan aman

Panitia (Rundown live): semua simpan lewat fungsi basis data `mw_rundown_change`
(`supabase/migrations/wam-2026/202611200301_main_wam_panitia.sql:37`): satu transaksi, baris dikunci berurutan id (tak ada
deadlock antar dua panitia), tiap sesi dicek terhadap `updated_at` yang dilihat panitia (trigger `clock_timestamp`,
tiap perubahan versinya beda), draf tidak disentuh, log "Riwayat perubahan" ditulis di transaksi yang sama. Versi lama →
`RUNDOWN_CHANGED` → 409 "Jadwal ini baru saja diubah <nama>. Muat ulang…" (`src/lib/server/main-wam/panitia/rundown.ts:127`);
`UbahJamSheet` menawarkan "Muat ulang". Bentrok jam dicek lagi di server (`planShift`, 422). **OK**, dites di
`src/lib/server/main-wam/panitia/rundown-change.test.ts` (dua orang bersamaan: yang kedua ditolak, tak ada notifikasi, tak ada
langkah perjalanan bergeser; sesi hilang 404; sesi batal tak bisa diubah jamnya 409; hari lain 422).

Admin (`src/lib/server/main-wam/admin/sessions.ts`): `updateSession` memakai `where updated_at = version` (baris 156),
`shiftSessions` memakai fungsi `mw_admin_shift_sessions` dengan versi tiap sesi. UI admin selalu mengirim `version`.
**Risiko**: (a) API menerima `version` kosong (`version: input.version ?? null`), jadi klien lain tanpa versi bisa menimpa;
(b) `updateSession` menyimpan baris, menulis log, lalu mengirim notifikasi dalam tiga langkah terpisah: bila log gagal,
perubahannya sudah tersimpan tapi admin melihat galat. Rekomendasi: wajibkan `version` di `sessionPutSchema` (satu baris,
tapi menyentuh `lib/main-wam/admin/requests.ts` milik agen E) dan pindahkan ke fungsi basis data seperti panitia.

Catatan: sesi yang tidak ikut digeser dibaca ulang di server tepat sebelum simpan, tapi tidak dikunci
(`changeSession`, baca lalu `rpc`); jendela waktunya milidetik. Risiko kecil, diterima.

## 3. Isi notifikasi (diperbaiki)

Sebelumnya isi hanya jam baru ("Pemaparan departemen 08.00–12.30.") tanpa jam lama, dipotong 300 karakter di tengah kata,
dan Pindah tempat tanpa tempat lama. Sekarang (`src/lib/main-wam/panitia/rundown.ts`, `scheduleNotice`, `placeNotice`,
`noticeRange`):

- Ubah jam: "Pemaparan departemen kini 08.30–12.30, tadinya 08.00–12.00. Makan siang kini 12.30–13.30, tadinya 12.00–13.00."
  Maksimal tiga sesi disebut, sisanya "Dan 2 sesi lain ikut bergeser."; selesai di hari berikutnya ditulis ", selesai besok".
- Pindah tempat: "Pemaparan departemen (08.00–12.00) pindah ke Lawn, tadinya Aula Utama." (jamnya disebut karena dua sesi
  bisa sama judulnya).
- Batalkan / Kembalikan: sudah menyebut hari dan jam; tidak diubah.
- Baris di lonceng memakai kalimat pertama (`noteLine`, `peserta/notifications.ts`), jadi beritanya sudah ada di baris itu.
- Tag `sesi-<id>` (`rundown.ts:195`, admin `sessions.ts:163`): di HP, notifikasi baru tentang sesi yang sama **mengganti** yang
  lama (`tag` + `renotify` di `public/wam/sw.js`). Di lonceng aplikasi tiap perubahan tetap satu catatan baru (riwayat);
  itu disengaja. Sesi lain yang ikut bergeser tidak punya tag sendiri (satu notifikasi untuk satu perubahan): OK.
- "Siapa yang mengubah" tidak ditulis (sesuai permintaan).
- Bug kecil diperbaiki: log "dikabari" ditulis `notified=true` oleh basis data sebelum notifikasi dikirim; kalau
  pengiriman gagal, Riwayat tetap menulis "dikabari 0 orang". Sekarang dikembalikan ke `notified=false` (dites).

Notifikasi admin (`src/lib/main-wam/admin/rundown.ts:164`, `changeNote`, `shiftNote`) sudah memuat "(tadinya …)" untuk jam
dan tempat: OK, tidak diubah.

## 4. Siapa yang menerima

Semua jalur memakai `to: { audience: { type: "semua" } }` (`rundown.ts:196`, admin `sessions.ts:133`), yang berarti semua
orang yang Main WAM-nya menyala (`mainWamAudience`, `notes.ts:42`): semua akun WAM aktif, BOD dan panitia termasuk; selama
mode uji hanya penguji + Panitia WAM. Tidak ada yang tahu "siapa terdampak": model sesi tidak punya audiens
(`MwSession` tidak punya kolom itu), dan kelompok kegiatan, kamar, atau tiket tidak dipakai sebagai pembatas. **Celah (butuh
keputusan)**. Yang sudah dilakukan: teks spesifik (jam, tempat, judul) sehingga perubahan kecil bisa dibaca sekilas dan tag
membuat HP tidak menumpuk. Rekomendasi: (a) kolom `mw_sessions.audience` (semua / departemen / kelompok kegiatan) dipakai
oleh `sendMainWamNote` lewat `resolveAudience` yang sudah ada (butuh migrasi dan UI di editor sesi; `notes.ts` saat ini dikerjakan
agen lain); (b) tanpa migrasi: untuk perubahan tempat pada sesi `optional`, kabari hanya yang pernah absen/ikut. Tidak
saya bangun karena mengubah siapa yang tidak diberi tahu adalah keputusan produk. Sesi yang sudah selesai bisa disunting dan
tetap mengirim "Jadwal berubah"; pertimbangkan mematikan sakelar "Kabari peserta" bila `rowState = done` (belum dibuat).

## 5. Jam tenang, push, klik push

`notePushTopic("jadwal") = "pengumuman"` (`src/lib/main-wam/notify.ts:21`): selalu dikirim, juga di jam tenang 21.00–06.00
(KONTRAK keputusan 9). OK. Klik push: service worker (`public/wam/sw.js`, `notificationclick`) memfokuskan jendela WAM yang
sedang terbuka dan `navigate(url)`, atau membuka jendela baru; `url` = tautan sesi, jadi Detail sesi terbuka dengan data
segar (muat penuh). OK **asal #1 diperbaiki**. Pengiriman push gagal ditelan diam (`.catch(() => undefined)` di
`notes.ts:114`): lonceng tetap terisi, push bisa hilang tanpa jejak (Risiko; log pengiriman milik agen push).

## 6. Aplikasi yang sedang terbuka (diperbaiki)

Sebelumnya (semua hal berikut dibaca dari kode): layar peserta dirender server; `router.refresh()` hanya terjadi (a) di Beranda
pada momen berikutnya yang dihitung server (`RefreshAt`, `nextChangeAt`), (b) saat aplikasi kembali ke depan setelah >60 detik di
latar (`MainWamShell.tsx:20,113`), (c) panitia Rundown live tiap 60 detik. Perubahan jadwal oleh orang lain **tidak** memicu apa-apa
di HP peserta yang terbuka: push hanya menampilkan notifikasi (service worker tidak memberi tahu halaman), dan cache router klien
menahan layar dinamis 30 detik (`next.config.ts:19`). Agenda tidak punya polling sama sekali.

Perbaikan: `ScheduleWatch` (`src/components/main-wam/peserta/Live.tsx:83`, dipasang di
`src/app/wam/acara/(app)/layout.tsx`, sekali untuk semua layar peserta dan panitia):
- tiap 30 detik, hanya saat aplikasi di depan dan online, GET `mainWamApi.scheduleVersion` (`/api/wam/acara/agenda/versi`,
  `src/lib/server/main-wam/peserta/version.ts`): satu kata dari dua kueri kecil (jumlah dan `updated_at` terbaru sesi terbit dan
  langkah `mw_trips`; draf tidak dihitung). Satu kata pendek, tanpa data orang.
- kata dibandingkan dengan kata yang dibaca layout saat layar digambar; beda → `router.refresh()` 0-5 detik kemudian secara acak
  (supaya 120 HP tidak memuat dalam detik yang sama), yang juga menembus cache 30 detik.
- saat kembali ke depan: tanya langsung. Gagal baca: diam, coba lagi. Tidak jalan di layar kamera dan Kuis live.
- Beban: ≤4 permintaan/detik untuk 120 HP (tiap permintaan = gerbang + 2 kueri kecil). Perubahan terlihat di HP terbuka paling
  lama ±35 detik (30 detik polling + 5 detik sebar). Dites (`schedule-watch.dom.test.tsx`, `version.test.ts`).
- **Celah yang tersisa**: kalau service worker meneruskan push ke halaman (`postMessage` + `clients.matchAll`), latensinya turun ke
  ±1 detik. `public/wam/sw.js` tidak boleh disentuh sesi ini; usul untuk agen push: di handler `push`, kirim
  `{ type: "mw-push", tag, url }` ke semua klien; di halaman, `navigator.serviceWorker.onmessage` memanggil `router.refresh()`.
- Panitia: Rundown live tetap 60 detik dan berhenti saat lembar terbuka (`RundownLive.tsx:59`); dua panitia yang menyunting
  bersamaan dilindungi versi (#2), bukan polling.

## 7. Layar peserta setelah perubahan (OK, dites)

Seluruhnya dari fungsi murni; matriks di `src/lib/main-wam/peserta/jadwal-berubah.test.ts` (timer palsu, WIB), per skenario:
kartu Sekarang (`nowView`), tiga kartu (`homeSlides`), baris Agenda dan pil "Jam berubah" / "Dibatalkan" (`agendaRows`,
`movedInRundown`), banner Detail sesi (`sessionView`), hitung mundur (`when`, `whenAt`, komponen `Until` yang menghitung dari
jam server), momen muat ulang berikutnya (`nextChangeAt`, `refreshDelay`: dihitung dari jam server, jadi HP yang jamnya melenceng
tetap benar).
- Diperbaiki: **Tempat berubah** tidak punya penanda sama sekali di Detail sesi (hanya jam). Sekarang banner berisi "Pindah ke
  Lawn, tadinya Aula Utama" (`placeChange`, kunci `peserta.change.place` id dan en), digabung dengan jam bila keduanya berubah.
  Baris Agenda tetap hanya "Jam berubah" untuk jam; perubahan tempat tidak diberi pil (keputusan desain, cukup di Detail dan notifikasi).
- Batal lalu Kembalikan: pil "Dibatalkan" hilang, tidak muncul "Jam berubah" salah (hanya status yang berubah).
- "Sampai jumpa besok" (`peserta.slides.tomorrow`) muncul bila tidak ada lagi sesi hari ini dan ada hari lain; teksnya "besok"
  walau hari berikutnya masih 2 hari lagi. Catatan kecil, tidak diubah.
- Ceklis menempel pada id sesi, jadi ikut; tab H-n pindah bila tanggal sesi persiapan berubah. Mulai (onboarding) statis,
  tidak memuat jadwal.

## 8. Jendela absen dan tablet wajah

Server menghitung jendela dari data sesi **saat permintaan** (`checkInWindow(session)` di `identifyFaces`,
`src/lib/server/main-wam/panitia/face-tablet.ts:110`; QR dan absen manual sama), jadi jendela otomatis memakai jam baru: OK.
Tablet yang sudah terbuka menyimpan jendela dari saat halaman dimuat dan tidak pernah memuat ulang sesinya: sesi digeser
mundur 30 menit lalu tablet tetap menampilkan "belum dibuka" atau "ditutup" dan **tidak mengirim wajah**. Diperbaiki:
`FaceTablet` memuat ulang data tiap 30 detik saat di depan (`useLiveRefresh(reload, 30_000)`), jadi nama sesi, jam, dan
jendela ikut. Dites sisi aturan (`windowOf(checkInWindow(baru))` di matriks); pengujian tablet nyata tidak bisa di sini.
Tepi: wajah yang antre offline membawa jamnya dan diterima hanya bila di dalam jendela **sekarang** (≤30 menit); sesi yang
digeser ke lebih lambat membuat antrean lama ditolak. Catatan, dibiarkan.
Absen QR disembunyikan (`QR_ABSEN_VISIBLE=false`); di Beranda tidak ada tombol Absen, jadi hanya jendela di tablet yang penting.

## 9. Perjalanan, kumpul, kartu Berangkat

Kartu Berangkat, hitung mundur, dan layar Perjalanan membaca **`mw_trips`**, bukan `mw_sessions`
(`src/lib/main-wam/peserta/home.ts:268` `travelCandidate`). Sebuah langkah bisa terikat ke sesi rundown
(`mw_trips.session_id`, "Sesi rundown" di editor Perjalanan), dan layar Perjalanan sudah menulis "Jam kumpul berubah · tadinya
05.45" dari log sesi itu (`saya.ts:68`), tapi jam langkahnya sendiri tidak ikut bergeser: panitia menggeser "Kumpul" di Rundown
live, kartu Berangkat tetap menghitung ke jam lama. Diperbaiki:
- `changeSession` (jam) menggeser langkah `mw_trips` yang terikat ke sesi yang tersimpan dengan menit yang sama
  (`moveLinkedTrips`, `rundown.ts:108`; hanya Ubah jam, tidak untuk tempat atau batal). Gagal = perubahan sesi tetap berlaku.
  Dites (`rundown-change.test.ts`).
- Hitung mundur kartu Berangkat kini memicu muat ulang pada momen hitungnya (`until: info.countAt`), jadi setelah jam kumpul lewat,
  kartu pindah menghitung ke keberangkatan, tidak menunggu momen lain (dites).
- Pembaruan langkah (admin atau panitia) ikut kata versi (#6), jadi HP terbuka memuat ulang.
- **Celah**: (a) Admin WAM → Perjalanan mengubah jam langkah **tanpa notifikasi dan tanpa log**
  (`src/lib/server/main-wam/admin/trips.ts:50`); (b) perubahan sesi lewat editor Rundown admin tidak menggeser langkah terikat
  (sengaja, supaya admin yang juga menyunting Perjalanan tidak bergeser dua kali). Rekomendasi: sakelar "Kabari peserta" di
  editor Perjalanan (butuh UI dan skema, serta log), dan pertimbangkan mengikat langkah ke sesi sebagai sumber tunggal.
- Sesi `kind = perjalanan` atau `makan` tanpa langkah terikat berperilaku seperti sesi biasa (kartu Sekarang, Agenda);
  makan yang bergeser mengubah jendela 90 menit "makan mengalah" (dites).

## 10. Offline dan data basi

Tidak ada cache halaman bertanda tangan (`sw.js` hanya halaman offline), jadi HP offline menampilkan apa yang sudah ada di layar.
Beranda, Agenda dan Panduan menampilkan banner "Offline. Data terakhir HH.mm" saat `navigator.onLine === false`
(`Live.tsx:28`, dipakai di `AgendaScreen.tsx:51`, `BerandaScreen.tsx:35`). Hitung mundur terus berjalan dengan jam server + selisih.
Saat sinyal kembali, `ScheduleWatch` bertanya segera dan memuat ulang bila ada perubahan. **OK**. Catatan: Detail sesi (lembar) dan
Perjalanan tidak punya banner offline sendiri (hanya layar belakang). Risiko kecil.

## 11. Kasus tepi (semua dites di `jadwal-berubah.test.ts`)

| Kasus | Perilaku | Vonis |
|---|---|---|
| Digeser lebih lambat saat app terbuka | Kartu "sedang berlangsung" → "50 menit lagi" ke jam baru; momen muat ulang dihitung ulang; absen buka 30 menit sebelum jam baru | OK |
| Lewat tengah malam (21.00–00.30) | Tetap sesi hari mulainya (Agenda hari 1, menyala setelah 00.00); setelah selesai, kartu pindah ke sesi besok; absen tutup 01.00; teks notifikasi ", selesai besok"; panitia diminta konfirmasi (sudah ada) | OK |
| Dipindah ke hari lain (admin) | Baris pindah tab, "Jam berubah" jelas; Rundown live menolak hari lain (422) | OK |
| Sesi yang sedang jadi "Sekarang" dibatalkan | Kartu langsung ke sesi berikut; tidak dianggap "selesai" di kartu Selesai; baris dicoret tanpa "Jam berubah"; momen muat ulang tidak menunggu jamnya | OK (peserta melihatnya ≤35 detik) |
| Dua sesi tumpang tindih setelah digeser | Rundown live menolak bentrok yang baru (422, daftar centang); admin hanya diperingatkan (`overlaps`); kartu memilih sesi nyata lebih dulu dari makan, lalu yang mulai lebih dulu | OK |
| Jam dimajukan ke sebelum "sekarang" saat orang sudah hadir | "Hadir 10.05" tetap (catatan absen tidak disentuh); sesi langsung "selesai"; yang belum absen masih punya jendela sampai 30 menit setelah akhir baru (hanya jika QR dinyalakan) | OK |
| Hari acara tanpa sesi tersisa | "Hari ini selesai" + "Besok 06.00 …"; semua batal → kartu menampilkan sesi hari berikut; hari terakhir → selesai tanpa besok; irisan "Sampai jumpa besok" | OK |
| Makan / perjalanan berubah jam | Lihat #9 | Diperbaiki |
| Zona waktu | Semua aturan lewat `wibDate/wibTime/wibInstant`; 00.30 WIB = 17.30 UTC hari sebelumnya, dites; hitung mundur memakai jam server | OK |

## 12. Bahasa Inggris

Judul dan isi notifikasi ditulis server dalam bahasa Indonesia dan disimpan begitu (KONTRAK §6: "Notifikasi yang ditulis server
saat dikirim"). Peserta berbahasa Inggris menerima "Jadwal berubah … kini 08.30, tadinya 08.00" di lonceng dan push. Banner Detail
sesi dan pil Agenda sudah dua bahasa (dihitung saat render dari log). **Celah**. Rekomendasi: simpan notifikasi jadwal sebagai data
terstruktur (jenis, sesi, jam lama, jam baru, tempat) di `mw_notes` (kolom jsonb) dan susun teksnya di klien per bahasa; push
tetap satu bahasa kecuali ada bahasa per perangkat. Butuh migrasi dan perubahan `notes.ts` (dikerjakan agen lain).

## 13. Pengingat otomatis

Tidak ada pengingat terjadwal (tanpa cron, KONTRAK baris 489): tidak ada "sesi mulai 15 menit lagi". Karena itu tidak ada pengingat
berjam lama yang tertinggal setelah perubahan. Pengingat ceklis di Beranda dihitung saat render dari sesi Sekarang. OK.

## Yang diubah

`src/lib/main-wam/panitia/rundown.ts` (isi notifikasi), `src/lib/server/main-wam/panitia/rundown.ts` (isi notifikasi, log
"dikabari", langkah perjalanan), `src/lib/server/main-wam/peserta/version.ts` + `src/app/api/wam/acara/agenda/versi/route.ts` +
`src/lib/routes.ts` (`mainWamApi.scheduleVersion`), `src/lib/main-wam/peserta/watch.ts` + `Live.tsx` (`ScheduleWatch`) +
`src/app/wam/acara/(app)/layout.tsx` (dipasang), `FaceTablet.tsx` (muat ulang 30 detik), `peserta/home.ts` (`until` kartu
Berangkat), `peserta/agenda.ts` + `session.ts` + i18n `peserta.change.place` id/en (tempat berubah).
Tes baru: `jadwal-berubah.test.ts`, `rundown-change.test.ts`, `version.test.ts`, `schedule-watch.dom.test.tsx`; `rundown.test.ts` diperbarui.

## Tidak bisa diverifikasi di sini

Push nyata (VAPID, jam tenang, penggantian lewat tag, klik membuka sesi), HP nyata (aplikasi terpasang, latar/depan, sinyal
hilang), tablet wajah dengan kamera, basis data nyata (status migrasi dan aturan tautan di #1; versi `updated_at` ke string).
Tes memakai basis data tiruan. Tidak ada Playwright: tidak ada UI baru selain satu baris teks di banner Detail sesi (dites
sebagai fungsi murni).
