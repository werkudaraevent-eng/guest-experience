/*
 * Pelatihan Jejak karbon (KONTRAK 44): topik Panduan "Jejak karbon" dan tur di layarnya.
 * `karbonGuide.*`. Angka dan nama tombol tidak diketik di sini: angka datang dari CARBON_FACTORS lewat
 * carbon-training.ts, nama tombol dari teks layarnya sendiri (`peserta.carbon.form.*`), jadi panduan ikut
 * berubah bila hitungan atau layarnya berubah. Indonesia adalah sumbernya.
 */
export const idKarbonPanduan = {
  "karbonGuide.list.kicker": "Panduan",
  "karbonGuide.list.title": "Jejak karbon",
  "karbonGuide.list.sub": "Cara mengisi dan cara angkamu dihitung",

  "karbonGuide.title": "Panduan Jejak karbon",

  "karbonGuide.tourShow": "Tunjukkan di layar",

  "karbonGuide.apa.title": "Apa itu jejak karbon",
  "karbonGuide.apa.text": "Ukuran gas rumah kaca dari kegiatan kita selama WAM, dalam kilogram CO₂e. Makin kecil angkanya, makin ringan jejaknya. Ini angka untuk berkaca, bukan nilai, dan tidak ada yang dibayar.",

  "karbonGuide.isi.title": "Cara mengisi",
  "karbonGuide.isi.angka.title": "Isi tiga angka",
  "karbonGuide.isi.angka.text": "{bottles}, {laptop}, dan {phone}. Ketuk minus atau plus, tahan supaya cepat, atau ketik angkanya. Kosong berarti 0.",
  "karbonGuide.isi.sendiri.title": "Tidak ikut rombongan?",
  "karbonGuide.isi.sendiri.text": "Ketuk {own}, lalu isi asal, kendaraan, dan jaraknya. Mau kembali? Ketuk baris yang sama, lalu {group}.",
  "karbonGuide.isi.simpan.title": "Ketuk {save}",
  "karbonGuide.isi.simpan.text": "Angka di atas ikut berubah saat kamu mengisi, tetapi baru tersimpan setelah kamu ketuk {save}.",
  "karbonGuide.isi.panitia.title": "Sisanya dari panitia",
  "karbonGuide.isi.panitia.text": "{room}, {trip}, dan {meals} terisi dari pembagian kamar, tiket, dan rundown. Makan, perjalanan, dan sampah tambahan selama acara dicatat panitia dan dibagi rata ke semua peserta. Kalau ada yang keliru, kabari lewat Bantuan.",
  "karbonGuide.isi.help": "Buka Bantuan",

  "karbonGuide.hitung.title": "Cara angkamu dihitung",
  "karbonGuide.hitung.text": "Data kegiatan dikali faktor emisi, lalu dijumlah. Contoh satu peserta rekaan:",
  "karbonGuide.hitung.kamar": "{nights} malam × {factor} kg, dibagi {people} penghuni",
  "karbonGuide.hitung.perjalanan": "Kereta {km} km × {factor} kg",
  "karbonGuide.hitung.makan": "{n} porsi × {factor} kg",
  "karbonGuide.hitung.botol": "{n} botol × {factor} kg",
  "karbonGuide.hitung.laptop": "{n} jam × {kwh} kWh × {grid} kg",
  "karbonGuide.hitung.hp": "{n} kali × {kwh} kWh × {grid} kg",
  "karbonGuide.hitung.total": "Jumlah",
  "karbonGuide.hitung.sendiri": "Naik mobil {km} km × {factor} kg menjadi {kg}, menggantikan perjalanan rombongan. Dihitung satu kendaraan, tidak dibagi penumpang. Pilihan {other} belum dihitung.",

  "karbonGuide.langkah.title": "Langkah kecil",
  "karbonGuide.langkah.tumblerTitle": "Bawa tumbler",
  "karbonGuide.langkah.tumbler": "Satu botol plastik dihitung {factor} kg.",
  "karbonGuide.langkah.makanTitle": "Ambil makan secukupnya",
  "karbonGuide.langkah.makan": "Satu porsi dihitung {factor} kg, dan sisanya menjadi sampah.",
  "karbonGuide.langkah.hotelTitle": "Matikan AC dan lampu saat keluar kamar",
  "karbonGuide.langkah.hotel": "Setelah tagihan hotel masuk, listrik kamar ikut dihitung.",
  "karbonGuide.langkah.rombonganTitle": "Ikut rombongan bila bisa",
  "karbonGuide.langkah.rombongan": "Kereta {train} kg per penumpang-km, satu mobil {car} kg per km.",

  "karbonGuide.tanya.title": "Pertanyaan umum",
  "karbonGuide.tanya.different.q": "Kenapa angkaku beda dengan temanku?",
  "karbonGuide.tanya.different.a": "Angka dihitung per orang. Tiket, penghuni kamar, botol, jam laptop, dan perjalanan sendiri berbeda-beda. Beda angka bukan beda nilai.",
  "karbonGuide.tanya.change.q": "Kapan angkaku bisa diubah?",
  "karbonGuide.tanya.change.a": "Sampai seminggu setelah hari terakhir acara. Ubah isianmu lalu ketuk {save} lagi. Setelah itu pengisian ditutup dan angkamu hanya bisa dilihat.",
  "karbonGuide.tanya.use.q": "Datanya dipakai untuk apa?",
  "karbonGuide.tanya.use.a": "Isianmu hanya dipakai menghitung angkamu, dan peserta lain tidak melihatnya. Total dan rata-rata acara dihitung dari data acara, bukan dari isianmu, untuk laporan dampak WAM.",
  "karbonGuide.tanya.approx.q": "Kenapa ada tanda ≈ atau tulisan tiketmu belum terdata?",
  "karbonGuide.tanya.approx.a": "Datamu belum lengkap, misalnya daftar kursi atau pembagian kamar belum terbit. Sementara itu dipakai perkiraan, dan angkanya ikut diperbarui setelah datanya masuk.",
  "karbonGuide.tanya.pay.q": "Apakah ada yang harus dibayar atau ditanam?",
  "karbonGuide.tanya.pay.a": "Tidak. Jejak karbon hanya dicatat. Tidak ada penebusan, pohon, atau kontribusi.",

  "karbonGuide.katalog.open": "Lihat {n} faktor emisi",

  "karbonGuide.tour.label": "Tur Jejak karbon",
  "karbonGuide.tour.count": "{n} dari {total}",
  "karbonGuide.tour.next": "Berikutnya",
  "karbonGuide.tour.done": "Selesai",
  "karbonGuide.tour.skip": "Lewati tur",
  "karbonGuide.tour.angka.title": "Ini angka kamu",
  "karbonGuide.tour.angka.text": "Perkiraan jejak karbonmu selama WAM, dalam kg CO₂e. Angkanya ikut berubah saat kamu mengisi.",
  "karbonGuide.tour.isi.title": "Ini yang kamu isi",
  "karbonGuide.tour.isi.text": "{bottles}, {laptop}, {phone}, dan perjalanan sendiri bila tidak ikut rombongan. Lalu ketuk {save}.",
  "karbonGuide.tour.data.title": "Ini dari panitia",
  "karbonGuide.tour.data.text": "{room}, {trip}, dan {meals} sudah terisi. Tidak perlu kamu ubah.",
} as const;
