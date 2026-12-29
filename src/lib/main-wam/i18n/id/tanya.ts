/*
 * Tanya AI, asisten Moxy (24 Des 2026, bernama Ema sampai 29 Des): tombol di Beranda, baris di Panduan dan bantuan, dan lembar percakapannya. Keys `tanya.*`;
 * en/tanya.ts memuat kunci yang sama dalam bahasa Inggris. Pertanyaan pembuka per peran ada di src/lib/main-wam/tanya.ts.
 */
export const idTanya = {
  "tanya.button": "Tanya {name}",
  "tanya.subtitle": "Asisten AI WAM 2026",
  "tanya.help.row": "Tanya {name}",
  "tanya.help.rowSub": "Tanya jadwal, kamar, kursi, atau cara pakai aplikasi",

  "tanya.startersTitle": "Coba tanyakan",
  "tanya.field": "Pertanyaanmu",
  "tanya.placeholder": "Tulis pertanyaanmu",
  "tanya.send": "Kirim pertanyaan",
  "tanya.you": "Kamu:",
  "tanya.assistant": "{name} menjawab:",
  "tanya.hello": "Halo,",
  "tanya.helloName": "Halo {who},",
  "tanya.greeting": "aku {name}. Mau cek jadwal, kamar, kursi, atau poinmu? Tanya saja di sini.",
  "tanya.greetingBod": "aku {name}. Aku bisa merangkum kehadiran, kuesioner, MBTI, kelompok, dan klasemen WAM untukmu.",
  "tanya.greetingNavigator": "aku {name}. Mau cek jadwal atau catatan sesi? Tanya saja di sini.",
  "tanya.thread": "Percakapan",
  "tanya.loading": "{name} sedang mencari jawaban",
  "tanya.error": "Jawaban belum bisa dimuat. Coba lagi sebentar lagi.",
  "tanya.retry": "Coba lagi",
  "tanya.note": "Percakapan hilang saat ditutup.",

  // Pertanyaan pembuka
  "tanya.start.gather": "Jam berapa kumpul untuk berangkat?",
  "tanya.start.group": "Siapa saja anggota kelompokku?",
  "tanya.start.table": "Aku duduk di meja berapa saat Awarding Night?",
  "tanya.start.points": "Bagaimana cara dapat poin?",
  "tanya.start.me": "Apa saja yang perlu aku siapkan?",
  "tanya.start.running": "Sesi apa yang sedang berjalan?",
  "tanya.start.attention": "Apa yang perlu panitia perhatikan sekarang?",
  "tanya.start.checkIn": "Bagaimana cara peserta absen?",
  "tanya.start.standings": "Bagaimana klasemen kelompok sekarang?",
  "tanya.start.attendance": "Departemen mana yang kehadirannya paling rendah?",
  "tanya.start.mbti": "Bagaimana sebaran MBTI di tiap kelompok?",
  "tanya.start.survey": "Apa harapan peserta untuk WAM 2026 di kuesioner?",
  "tanya.start.today": "Apa agenda hari ini?",
  "tanya.start.notes": "Apa catatanku untuk sesi berikutnya?",
  "tanya.start.pic": "Siapa PIC sesi berikutnya?",
} as const;
