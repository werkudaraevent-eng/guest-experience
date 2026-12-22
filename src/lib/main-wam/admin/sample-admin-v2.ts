/**
 * Sample data for Admin WAM 2026 (Peserta & MBTI, GTS Bank Spot, Moderasi & Acara, Intern)
 * and BOD Data screen. Used in dev-preview and when new tables are empty/unmigrated.
 */

export const MBTI_TYPES = [
  "INTJ", "INTP", "ENTJ", "ENTP",
  "INFJ", "INFP", "ENFJ", "ENFP",
  "ISTJ", "ISFJ", "ESTJ", "ESFJ",
  "ISTP", "ISFP", "ESTP", "ESFP",
] as const;

export type MbtiType = (typeof MBTI_TYPES)[number];
export type MbtiGroup = "Analis" | "Diplomat" | "Penjaga" | "Penjelajah";

export function mbtiGroupOf(type: string | null | undefined): MbtiGroup | null {
  if (!type || type.length !== 4) return null;
  const upper = type.toUpperCase();
  if (upper[1] === "N" && upper[2] === "T") return "Analis";
  if (upper[1] === "N" && upper[2] === "F") return "Diplomat";
  if (upper[1] === "S" && upper[3] === "J") return "Penjaga";
  if (upper[1] === "S" && upper[3] === "P") return "Penjelajah";
  return null;
}

export const MBTI_SUMMARY: Record<string, string> = {
  INTJ: "Strategis, terstruktur, dan suka merancang solusi jangka panjang.",
  INTP: "Analitis, ingin tahu tinggi, dan jeli menemukan pola baru.",
  ENTJ: "Tegas mengambil keputusan dan nyaman memimpin koordinasi tim.",
  ENTP: "Kreatif mencari alternatif, cepat beradaptasi, dan suka diskusi.",
  INFJ: "Peka pada kebutuhan tim dengan arah nilai yang jelas.",
  INFP: "Idealis, suportif, dan membawa empati dalam kolaborasi.",
  ENFJ: "Hangat memotivasi rekan dan menjaga kekompakan kelompok.",
  ENFP: "Antusias, komunikatif, dan mudah mencairkan suasana tim.",
  ISTJ: "Teliti, konsisten pada jadwal, dan dapat diandalkan.",
  ISFJ: "Perhatian pada detail kecil dan membantu anggota lain dengan tenang.",
  ESTJ: "Terorganisasi, praktis, dan fokus menuntaskan target bersama.",
  ESFJ: "Ramah, kooperatif, dan aktif menjaga kebersamaan acara.",
  ISTP: "Tenang saat situasi tak terduga dan cepat bertindak praktis.",
  ISFP: "Fleksibel, peka estetika, dan nyaman berkontribusi lewat aksi.",
  ESTP: "Berani mencoba tantangan baru dan energik di lapangan.",
  ESFP: "Ceria, spontan, dan menghidupkan energi panggung bersama tim.",
};

export type QuestionnaireAnswerEntry = {
  question: string;
  answer: string;
  /** Where it helps: Kamar, Kelompok & tempat duduk, or Logistik (none: profile). */
  group?: string;
};

export type AdminParticipantRow = {
  id: string;
  fullName: string;
  department: string;
  groupName: string | null;
  role: "Peserta" | "BOD" | "GM" | "HOD" | "Intern";
  mbti: string | null;
  questionnaireDone: boolean;
  shirtSize: string | null;
  dietNote: string | null;
  answers: QuestionnaireAnswerEntry[];
};

export const SAMPLE_ADMIN_PARTICIPANTS: AdminParticipantRow[] = [
  {
    id: "p-01", fullName: "Rani Wulandari", department: "CoE", groupName: "OPUS", role: "Peserta",
    mbti: "ENFP", questionnaireDone: true, shirtSize: "M", dietNote: "Tidak ada pantangan",
    answers: [
      { question: "Harapan utama di WAM 2026", answer: "Lebih akrab dengan rekan lintas divisi dan selaras pada target 2027." },
      { question: "Preferensi aktivitas", answer: "Suka tantangan kelompok santai dan permainan strategi ringan." },
      { question: "Peran alami dalam tim", answer: "Penggerak ide dan pencair suasana." },
    ],
  },
  {
    id: "p-02", fullName: "Bima Prasetyo", department: "Finance", groupName: "OPUS", role: "Peserta",
    mbti: "INTJ", questionnaireDone: true, shirtSize: "L", dietNote: "Kurangi pedas",
    answers: [
      { question: "Harapan utama di WAM 2026", answer: "Memahami arah strategis perusahaan tahun depan." },
      { question: "Preferensi aktivitas", answer: "Tebak lokasi, kuis strategi, dan sesi diskusi terarah." },
      { question: "Peran alami dalam tim", answer: "Perencana strategi dan pengatur waktu." },
    ],
  },
  {
    id: "p-03", fullName: "Dewi Kartika", department: "HRGA", groupName: "CARBON", role: "Peserta",
    mbti: "ISFJ", questionnaireDone: true, shirtSize: "M", dietNote: "Alergi udang",
    answers: [
      { question: "Harapan utama di WAM 2026", answer: "Membangun komunikasi hangat antar tim operasional dan support." },
      { question: "Preferensi aktivitas", answer: "Wisata kuliner, foto bareng tim, dan Night Bingo." },
      { question: "Peran alami dalam tim", answer: "Penjaga detail logistik dan kekompakan." },
    ],
  },
  {
    id: "p-04", fullName: "Putra Mahendra", department: "Art & Creative", groupName: "NEON", role: "Peserta",
    mbti: "ENTP", questionnaireDone: true, shirtSize: "L", dietNote: "Tidak ada pantangan",
    answers: [
      { question: "Harapan utama di WAM 2026", answer: "Kolaborasi kreatif yang lebih segar untuk kampanye 2027." },
      { question: "Preferensi aktivitas", answer: "Karaoke Battle, foto kreatif, dan wahana seru." },
      { question: "Peran alami dalam tim", answer: "Pemantik konsep dan eksekusi visual." },
    ],
  },
  {
    id: "p-05", fullName: "Ayu Lestari", department: "Sales & Marketing", groupName: "HAIKU", role: "Peserta",
    mbti: "ESTJ", questionnaireDone: true, shirtSize: "S", dietNote: "Tidak minum kopi malam",
    answers: [
      { question: "Harapan utama di WAM 2026", answer: "Menyelaraskan pipeline penjualan dengan kesiapan produksi." },
      { question: "Preferensi aktivitas", answer: "Permainan kompetitif dengan skor jelas." },
      { question: "Peran alami dalam tim", answer: "Koordinator pembagian tugas." },
    ],
  },
  {
    id: "p-06", fullName: "Yoga Pratama", department: "Operasional", groupName: "ASTRA", role: "Peserta",
    mbti: "ISTP", questionnaireDone: true, shirtSize: "XL", dietNote: "Tidak ada pantangan",
    answers: [
      { question: "Harapan utama di WAM 2026", answer: "Berbagi praktik kerja lapangan yang lebih efisien." },
      { question: "Preferensi aktivitas", answer: "Wahana adrenalin dan tantangan luar ruang." },
      { question: "Peran alami dalam tim", answer: "Penyelesai masalah praktis di lapangan." },
    ],
  },
  {
    id: "p-07", fullName: "Wira Santoso", department: "Corporate", groupName: "LUNA", role: "GM",
    mbti: "ENTJ", questionnaireDone: true, shirtSize: "L", dietNote: "Tidak ada pantangan",
    answers: [
      { question: "Harapan utama di WAM 2026", answer: "Menumbuhkan kepemimpinan kolaboratif di tiap departemen." },
      { question: "Preferensi aktivitas", answer: "Diskusi kasus singkat dan apresiasi tim." },
      { question: "Peran alami dalam tim", answer: "Penentu arah dan prioritas." },
    ],
  },
  {
    id: "p-08", fullName: "Nadia Rahma", department: "HRGA", groupName: "CARBON", role: "Peserta",
    mbti: "INFJ", questionnaireDone: true, shirtSize: "M", dietNote: "Vegetarian fleksibel",
    answers: [
      { question: "Harapan utama di WAM 2026", answer: "Memahami aspirasi rekan kerja agar program HR makin tepat." },
      { question: "Preferensi aktivitas", answer: "Sesi refleksi santai dan eksplorasi kota." },
      { question: "Peran alami dalam tim", answer: "Pendengar dan perangkum ide." },
    ],
  },
  {
    id: "p-09", fullName: "Dimas Saputra", department: "Sales & Marketing", groupName: "OPUS", role: "Peserta",
    mbti: "ESFP", questionnaireDone: true, shirtSize: "L", dietNote: "Tidak ada pantangan",
    answers: [
      { question: "Harapan utama di WAM 2026", answer: "Menikmati momen kebersamaan dan pulang dengan semangat baru." },
      { question: "Preferensi aktivitas", answer: "Karaoke Battle dan tantangan spontan." },
      { question: "Peran alami dalam tim", answer: "Pembawa energi positif di panggung." },
    ],
  },
  {
    id: "p-10", fullName: "Sinta Permata", department: "Finance", groupName: "HAIKU", role: "Peserta",
    mbti: "ISTJ", questionnaireDone: true, shirtSize: "M", dietNote: "Tanpa kacang",
    answers: [
      { question: "Harapan utama di WAM 2026", answer: "Koordinasi pelaporan lebih cepat dan minim revisi." },
      { question: "Preferensi aktivitas", answer: "Night Bingo dan wisata santai." },
      { question: "Peran alami dalam tim", answer: "Pengecek kelengkapan aturan dan bukti." },
    ],
  },
  {
    id: "p-11", fullName: "Galih Nugroho", department: "Art & Creative", groupName: "ASTRA", role: "Peserta",
    mbti: "ISFP", questionnaireDone: false, shirtSize: "L", dietNote: null,
    answers: [
      { question: "Status kuesioner", answer: "Belum selesai diisi (menunggu bagian akhir)." },
    ],
  },
  {
    id: "p-12", fullName: "Hana Safitri", department: "Operasional", groupName: null, role: "Intern",
    mbti: "ENFJ", questionnaireDone: true, shirtSize: "S", dietNote: "Tidak ada pantangan",
    answers: [
      { question: "Harapan utama di WAM 2026", answer: "Belajar alur pelaksanaan acara perusahaan dari dekat." },
      { question: "Preferensi aktivitas", answer: "Dokumentasi lapangan dan bantu kelancaran sesi." },
      { question: "Peran alami dalam tim", answer: "Penghubung komunikasi kru." },
    ],
  },
];

export type GtsSpotCategory = "lokasi" | "meme" | "teman" | "lainnya";

export type AdminGtsSpot = {
  id: string;
  name: string;
  category: GtsSpotCategory;
  imageUrl: string;
  distractors: string[];
  active: boolean;
};

export const SAMPLE_GTS_SPOTS: AdminGtsSpot[] = [
  { id: "spot-1", name: "Alun-Alun Kota Batu", category: "lokasi", imageUrl: "/wam/demo/foto-01.svg", distractors: ["Taman Selecta", "Coban Talun", "Bukit Paralayang"], active: true },
  { id: "spot-2", name: "Bukit Paralayang", category: "lokasi", imageUrl: "/wam/demo/foto-02.svg", distractors: ["Museum Angkut", "Gunung Panderman", "Cangar"], active: true },
  { id: "spot-3", name: "Coban Rondo", category: "lokasi", imageUrl: "/wam/demo/foto-03.svg", distractors: ["Coban Putri", "Sumber Maron", "Pantai Balekambang"], active: true },
  { id: "spot-4", name: "Batu Night Spectacular", category: "lokasi", imageUrl: "/wam/demo/foto-04.svg", distractors: ["Jatim Park 1", "Jatim Park 2", "Eco Green Park"], active: true },
  { id: "spot-5", name: "Museum Angkut", category: "lokasi", imageUrl: "/wam/demo/foto-05.svg", distractors: ["Batu Love Garden", "Predator Fun Park", "Selecta"], active: true },
  { id: "spot-6", name: "Meme Rapat Senin Pagi", category: "meme", imageUrl: "/wam/demo/foto-06.svg", distractors: ["Meme Kopi Habis", "Meme Deadline", "Meme Slide 80"], active: true },
  { id: "spot-7", name: "Foto Dimas Saat Outing", category: "teman", imageUrl: "/wam/demo/foto-07.svg", distractors: ["Foto Bima", "Foto Putra", "Foto Yoga"], active: true },
  { id: "spot-8", name: "Logo Lama Werkudara", category: "lainnya", imageUrl: "/wam/demo/foto-08.svg", distractors: ["Logo Baru", "Logo Anak Usaha", "Ikon WAM 2025"], active: true },
];

export type ModerationComment = { id: string; author: string; body: string; time: string; hidden: boolean };
export type ModerationPost = {
  id: string;
  author: string;
  kind: "Foto" | "Kartu teks";
  caption: string;
  imageUrl: string;
  time: string;
  hidden: boolean;
  reported: boolean;
  comments: ModerationComment[];
};

export const SAMPLE_MODERATION_POSTS: ModerationPost[] = [
  {
    id: "mod-1", author: "Putri", kind: "Foto", caption: "Berangkat bareng dari Stasiun Tugu, gerbong 4 sudah ramai.",
    imageUrl: "/wam/demo/foto-01.svg", time: "Hari 1 · 10.04", hidden: false, reported: false,
    comments: [
      { id: "mc-1", author: "Dimas", body: "Suasana gerbong pagi ini ramai sekali.", time: "10.05", hidden: false },
      { id: "mc-2", author: "Sari", body: "Siap lanjut foto di Stasiun Malang nanti sore.", time: "10.07", hidden: false },
    ],
  },
  {
    id: "mod-2", author: "Gilang", kind: "Kartu teks", caption: "Semangat hari kedua WAM 2026 di Kota Batu. Siap kumpul di aula utama.",
    imageUrl: "/wam/demo/foto-02.svg", time: "Hari 2 · 08.15", hidden: false, reported: false,
    comments: [
      { id: "mc-3", author: "Hana", body: "Gas terus kelompok ASTRA.", time: "08.19", hidden: false },
    ],
  },
  {
    id: "mod-3", author: "Dimas", kind: "Foto", caption: "Kopi hangat dulu sebelum sesi pertama dimulai.",
    imageUrl: "/wam/demo/foto-03.svg", time: "Hari 2 · 09.10", hidden: false, reported: true,
    comments: [
      { id: "mc-4", author: "Bima", body: "Titip satu americano tanpa gula ya.", time: "09.12", hidden: false },
    ],
  },
];

export type InternTaskRow = { id: string; title: string; assignee: string; dayLabel: string; done: boolean };

export const SAMPLE_INTERN_TASKS: InternTaskRow[] = [
  { id: "it-1", title: "Cek titik kumpul Stasiun Tugu Pintu Timur", assignee: "Hana", dayLabel: "Hari 1", done: true },
  { id: "it-2", title: "Siapkan properti Karaoke Battle panggung utama", assignee: "Rama", dayLabel: "Hari 1", done: false },
  { id: "it-3", title: "Bantu distribusi wristband Jatim Park 1", assignee: "Hana", dayLabel: "Hari 2", done: false },
  { id: "it-4", title: "Dokumentasi stan Night Bingo BNS", assignee: "Nisa", dayLabel: "Hari 2", done: false },
  { id: "it-5", title: "Cek sound system dan backdrop Award Night", assignee: "Rama", dayLabel: "Hari 3", done: false },
];

export const SAMPLE_CARBON_SUMMARY = {
  totalKg: 7740,
  participants: 60,
  filledCount: 48,
  avgKg: 129,
  sources: [
    { label: "Perjalanan kereta Yogyakarta - Malang (PP)", kg: 3960, pct: 51 },
    { label: "Hotel dan energi kamar (3 malam)", kg: 2140, pct: 28 },
    { label: "Konsumsi acara", kg: 1290, pct: 17 },
    { label: "Botol plastik, laptop, dan pengisian HP", kg: 350, pct: 4 },
  ],
};
