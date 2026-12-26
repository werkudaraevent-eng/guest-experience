/*
 * Poin aktivitas (23 Des 2026): Riwayat poin di Saya, dan keterangan poin satu baris di editor Momen dan Jejak karbon.
 * Keys `poin.*` dan `screen.points`; en/poin.ts memuat kunci yang sama dalam bahasa Inggris. Angka tidak pernah
 * diketik di sini: semuanya datang dari aturan poin Admin (readPointRules) lewat {variabel}.
 */
export const idPoin = {
  "screen.points": "Riwayat poin",

  // Saya
  "poin.me.row": "Riwayat poin",

  // Riwayat poin
  "poin.total": "Total poinmu",
  "poin.team": "Poinmu juga dihitung untuk tim di Klasemen WAM.",
  "poin.value": "+{n} poin",
  "poin.valueMinus": "{n} poin",
  "poin.list": "Riwayat poin",
  "poin.empty.title": "Belum ada poin",
  "poin.empty.text": "Poin muncul di sini setiap kamu posting Momen, menyelesaikan misi, atau mengisi Jejak karbon.",
  "poin.waiting": "Riwayat poin menunggu pembaruan sistem. Poinmu mulai tercatat setelah itu.",
  "poin.how.title": "Cara dapat poin",
  "poin.how.momen": "Posting Momen",
  "poin.how.momenSub": "Poin lagi setelah jeda {min} menit",
  "poin.how.gratitude": "Status berisi rasa syukur",
  "poin.how.gratitudeSub": "Bonus dari AI, di atas poin posting",
  "poin.how.gratitudeValue": "+{min} sampai +{max}",
  "poin.how.karbon": "Mengisi Jejak karbon",
  "poin.how.karbonSub": "Sekali, tidak harus lengkap",
  "poin.how.misi": "Menyelesaikan misi",
  "poin.how.misiSub": "Poin sesuai misinya",
  "poin.kind.misi": "Misi",
  "poin.kind.manual": "Poin dari panitia",
  "poin.kind.momen": "Posting Momen",
  "poin.kind.gratitude": "Bonus rasa syukur",
  "poin.kind.karbon": "Jejak karbon",

  // Keterangan satu baris di fitur
  "poin.hint.momen": "+{n} poin tiap posting · bonus sampai +{max} kalau statusmu berisi rasa syukur",
  "poin.hint.momenOnly": "+{n} poin tiap posting",
  "poin.hint.momenPause": "Poin posting berikutnya mulai pukul {time} · bonus sampai +{max} kalau statusmu berisi rasa syukur",
  "poin.hint.momenPauseOnly": "Poin posting berikutnya mulai pukul {time}",
  "poin.hint.gratitudeOnly": "Bonus sampai +{max} poin kalau statusmu berisi rasa syukur",
  "poin.hint.karbon": "+{n} poin sekali saat kamu mengisi, tidak harus lengkap",
  // Cara poin dihitung (Bantuan; dibuka dari Misi dan Riwayat poin)
  "poin.guide.title": "Cara poin dihitung",
  "poin.guide.link": "Cara poin dihitung",
  "poin.guide.linkSub": "Poin pribadi, poin tim, dan pembagian misi",
  "poin.guide.intro": "Ada dua poin: poin pribadimu dan poin timmu. Hampir semua yang kamu kerjakan menambah keduanya.",
  "poin.guide.earn": "Dari mana poinmu",
  "poin.guide.misiMandiri": "Misi mandiri",
  "poin.guide.misiMandiriSub": "Utuh untukmu, poin sesuai misinya",
  "poin.guide.misiKelompok": "Misi kelompok",
  "poin.guide.misiKelompokSub": "Dibagi rata ke semua anggota tim",
  "poin.guide.game": "Game",
  "poin.guide.gameSub": "Guess the Spot, Night Bingo, Karaoke, Wahana. Hanya untuk tim",
  "poin.guide.where": "Masuk ke mana",
  "poin.guide.mine": "Poin pribadimu",
  "poin.guide.mineText": "Momen, rasa syukur, Jejak karbon, misi mandiri, dan bagianmu dari misi kelompok. Dipakai untuk Peringkat Misi.",
  "poin.guide.team": "Poin tim",
  "poin.guide.teamText": "Misi kelompok dan poin game, ditambah rata-rata poin Momen, rasa syukur, Jejak karbon, dan misi mandiri semua anggota. Jadi tim 9 dan 10 orang setara. Dipakai untuk Klasemen WAM.",
  "poin.guide.example": "Contoh pembagian misi kelompok",
  "poin.guide.exampleText": "Tim 10 orang menyelesaikan misi kelompok 100 poin. Tim mendapat 100 poin, dan tiap anggota mendapat bagian 10 poin.",
  "poin.guide.exampleTeam": "untuk tim",
  "poin.guide.exampleEach": "bagian tiap anggota",
} as const;
