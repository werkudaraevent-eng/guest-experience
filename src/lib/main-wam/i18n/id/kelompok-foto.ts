/*
 * Foto kelompok (24 Des 2026): foto tim di Kelompokku, tombol gantinya, lembar unggah, dan jawaban server yang
 * dibaca peserta (src/lib/server/main-wam/kelompok-foto.ts memakai teks srv.* yang sama persis, supaya
 * translateKnown bisa menerjemahkannya). en/kelompok-foto.ts memuat kunci yang sama dalam bahasa Inggris.
 */
export const idKelompokFoto = {
  "kelompokFoto.alt": "Foto kelompok {name}",
  "kelompokFoto.empty": "Belum ada foto kelompok",
  "kelompokFoto.standard": "Gambar standar, sampai tim memasang fotonya",
  "kelompokFoto.standardAlt": "Gambar standar kelompok {name}",
  "kelompokFoto.add": "Pasang foto kelompok",
  "kelompokFoto.change": "Ganti foto kelompok",
  "kelompokFoto.left": "Sisa {n} kali",
  "kelompokFoto.used": "Sudah {max} kali, hubungi panitia",
  "kelompokFoto.waiting": "Foto kelompok menunggu pembaruan sistem.",
  "kelompokFoto.sheet.title": "Foto kelompok",
  "kelompokFoto.sheet.lead": "Satu foto untuk seluruh tim. Kelompokmu bisa memasang atau mengganti foto paling banyak {max} kali. Setelah itu, hanya panitia yang bisa menggantinya.",
  "kelompokFoto.sheet.last": "Ini kesempatan terakhir kelompokmu. Pilih foto yang paling kalian suka.",
  "kelompokFoto.sheet.pick": "Pilih foto",
  "kelompokFoto.sheet.pickOther": "Pilih foto lain",
  "kelompokFoto.sheet.save": "Pakai foto ini",
  "kelompokFoto.sheet.preview": "Pratinjau foto kelompok",
  "kelompokFoto.preparing": "Menyiapkan foto",
  "kelompokFoto.uploading": "Mengunggah {pct}%",
  "kelompokFoto.saving": "Menyimpan foto",
  "kelompokFoto.saved": "Foto kelompok terpasang",
  "srv.kelompokFoto.limit": "Foto kelompok sudah diganti 2 kali. Minta panitia untuk menggantinya.",
  "srv.kelompokFoto.notMember": "Hanya anggota kelompok ini yang bisa mengganti fotonya.",
  "srv.kelompokFoto.storage": "Penyimpanan foto kelompok belum disiapkan. Hubungi admin WAM.",
  "srv.kelompokFoto.notJpeg": "Isi berkas bukan foto JPEG. Pilih foto kelompok lagi.",
} as const;
