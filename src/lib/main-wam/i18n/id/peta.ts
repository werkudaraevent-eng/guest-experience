/*
 * Peta sekitar hotel (KONTRAK 47): the map of the 3 km around the hotel: Beranda's card, Saya's row, Detail sesi's link and the map
 * screen with its list, place sheet, "Lokasiku" and its states. Keys `peta.*` and `screen.map`; en/peta.ts holds the same keys in English.
 * The names of places, streets and the hotel are data (the table, the base map), never in here. Admin WAM's texts stay Indonesian
 * and live in the admin components.
 */
export const idPeta = {
  "screen.map": "Sekitar hotel",

  // Beranda's card, Saya's row
  "peta.card.title": "Sekitar hotel · 3 km",
  "peta.card.sub": "{n} tempat: makan, belanja, kesehatan, ibadah, wisata",
  "peta.card.open": "Buka peta sekitar hotel",
  "peta.me.row": "Peta dan cuaca Batu",
  "peta.me.rowSub": "Cuaca hari ini dan tempat sekitar hotel",
  "peta.me.value": "3 km",

  // The screen
  "peta.view": "Tampilan",
  "peta.view.map": "Peta",
  "peta.view.list": "Daftar",
  "peta.chips": "Kategori",
  "peta.chipCount": "{name}, {n} tempat",
  "peta.cat.semua": "Semua",
  "peta.cat.makan": "Makan",
  "peta.cat.belanja": "Belanja",
  "peta.cat.kesehatan": "Kesehatan",
  "peta.cat.atm": "ATM dan bank",
  "peta.cat.ibadah": "Ibadah",
  "peta.cat.wisata": "Wisata",
  "peta.cat.lainnya": "Lainnya",
  "peta.catFull.makan": "Makan dan minum",
  "peta.catFull.belanja": "Belanja dan oleh-oleh",
  "peta.catFull.kesehatan": "Kesehatan",
  "peta.catFull.atm": "ATM dan bank",
  "peta.catFull.ibadah": "Ibadah",
  "peta.catFull.wisata": "Wisata",
  "peta.catFull.lainnya": "Lainnya",
  "peta.map.label": "Peta sekitar hotel, radius 3 km. Panah menggeser peta, plus dan minus mengubah ukuran.",
  "peta.zoomIn": "Perbesar",
  "peta.zoomOut": "Perkecil",
  "peta.hotel.kicker": "Titik pusat peta",
  "peta.hotel.tag": "Hotel",
  "peta.hotel.note": "Titik pusat peta. Semua jarak dihitung dari sini.",
  "peta.attrib.lead": "Data peta ©",
  "peta.attrib.link": "kontributor OpenStreetMap",

  "peta.retry": "Coba lagi",
  "peta.close": "Tutup",

  // The place sheet
  "peta.place.near": "{distance} dari hotel, garis lurus · sekitar {min} menit jalan kaki",
  "peta.place.call": "Telepon {phone}",
  "peta.place.directions": "Arah",
  "peta.place.directionsTo": "Arah jalan kaki ke {name}",
  "peta.place.copy": "Salin alamat",
  "peta.place.copied": "Alamat disalin",
  "peta.place.copyFailed": "Tidak bisa menyalin. Salin alamat secara manual.",
  "peta.place.googleMaps": "Lihat di Google Maps",
  "peta.place.googleMapsOf": "Lihat {name} di Google Maps",
  "peta.place.showOnMap": "Lihat di peta",
  "peta.place.sheetOf": "Detail tempat",

  // Outside the map
  "peta.outside.title": "Di luar peta",
  "peta.outside.body": "Tidak digambar karena lebih dari 3 km dari hotel.",
  "peta.outside.far": "{km} km dari hotel · Naik kendaraan, tidak digambar di peta.",
  "peta.outside.directionsTo": "Arah naik mobil ke {name}",

  // Lokasiku
  "peta.loc.button": "Lokasiku",
  "peta.loc.buttonActive": "Lokasiku, aktif. Ketuk untuk menuju titikmu.",
  "peta.loc.kicker": "Lokasiku",
  "peta.loc.askTitle": "Tampilkan lokasimu?",
  "peta.loc.askBody": "Lokasimu hanya dipakai di HP ini dan tidak dikirim ke server.",
  "peta.loc.allow": "Izinkan lokasi",
  "peta.loc.later": "Nanti saja",
  "peta.loc.finding": "Mencari lokasimu",
  "peta.loc.deniedTitle": "Lokasi tidak diizinkan",
  "peta.loc.deniedBody": "Peta tetap bisa dipakai tanpa titik lokasimu. Untuk menyalakan, buka Pengaturan HP, pilih WAM, lalu Lokasi.",
  "peta.loc.understood": "Mengerti",
  "peta.loc.outsideTitle": "Kamu di luar peta",
  "peta.loc.outsideBody": "Kamu sekitar {distance} dari hotel, di luar batas 3 km. Titikmu tidak digambar di peta.",
  "peta.loc.toHotel": "Arah ke hotel",
  "peta.loc.failedTitle": "Lokasi belum ditemukan",
  "peta.loc.failedBody": "HP belum bisa menentukan lokasimu. Coba lagi di tempat terbuka.",
  "peta.loc.accuracy": "Lokasimu, akurat sekitar {meters} m",

  // States
  "peta.loading": "Memuat peta",
  "peta.failed.title": "Peta belum dapat dimuat",
  "peta.failed.body": "Daftar tetap bisa dipakai.",
  "peta.failed.list": "Lihat daftar",
  "peta.failed.banner": "Peta belum dapat dimuat. Daftar tetap bisa dipakai.",
  "peta.offline": "Offline. Peta dan daftar tetap tampil, tombol Arah butuh internet.",
  "peta.offline.toast": "Arah butuh internet",
  "peta.empty.title": "Belum ada titik di kategori ini",
  "peta.empty.body": "Coba Semua atau kategori lain.",
  "peta.empty.all": "Lihat Semua",

  // The list
  "peta.list.label": "Daftar tempat",
  "peta.list.row": "{name}, {category}, {distance}, {min} menit jalan kaki",
  "peta.list.walk": "{min} menit jalan",

  // Detail sesi
  "peta.session.see": "Lihat di peta",
  "peta.session.seeLabel": "Lihat {place} di peta",
  "peta.session.open": "Buka di Maps",
  "peta.session.openLabel": "Buka {place} di Google Maps",
} as const;
