/*
 * Data contoh WAM 2026 terbaru (FigCraft, sampai batch 9aj) untuk Mode demo dan layar baru.
 * Semua nama orang adalah nama samaran. Tidak ada data pribadi atau foto berwajah karyawan.
 * Dipakai sebagai cadangan saat tabel baru belum dimigrasi atau masih kosong dan Mode demo menyala.
 */

export const SAMPLE_V2_EVENT = {
  name: "WAM 2026",
  theme: "Shaping Tomorrow",
  startDate: "2027-01-05",
  endDate: "2027-01-08",
  venue: "Kota Batu",
  hotel: "Klub Bunga Theme Park Hotel",
  departure: "Stasiun Tugu Yogyakarta · Pintu Timur",
  awardNightTime: "18.00",
} as const;

export type SampleGroupV2 = {
  id: string;
  number: number;
  name: string;
  slug: string;
  members: { id: string; name: string; department: string; role?: "BOD" | "GM" | "HOD" | "Leader" }[];
  missionDone: number;
  missionPoints: number;
  scores: {
    gts: number;
    karaoke: number;
    bingo: number;
    wahana: number;
    misi: number;
    adjustment: number;
  };
};

const NAMES_POOL = [
  "Rani", "Bima", "Dimas", "Sari", "Nanda", "Raka", "Hendra", "Nadia", "Bagas", "Fajar",
  "Dewi", "Ayu", "Putra", "Yoga", "Wira", "Taufik", "Laras", "Galih", "Reza", "Sinta",
  "Lina", "Tari", "Wawan", "Nina", "Gilang", "Putri", "Hana", "Maya", "Hadi", "Reno",
  "Seno", "Vina", "Kiki", "Arif", "Eka", "Dina", "Riko", "Tia", "Yudi", "Mega",
  "Dian", "Agus", "Mila", "Bayu", "Risa", "Rizal", "Cici", "Feri", "Nisa", "Oka",
  "Puspita", "Qori", "Rama", "Salma", "Tio", "Umar", "Vera", "Wati", "Xena", "Zaki",
];

const DEPTS = ["CoE", "HRGA", "Finance", "Sales & Marketing", "Art & Creative", "Corporate", "Operasional"];

function makeMembers(offset: number): SampleGroupV2["members"] {
  return Array.from({ length: 10 }, (_, i) => ({
    id: `00000000-0000-4000-8900-${String(offset * 10 + i + 1).padStart(12, "0")}`,
    name: NAMES_POOL[(offset * 10 + i) % NAMES_POOL.length],
    department: DEPTS[(offset + i) % DEPTS.length],
  }));
}

export const SAMPLE_GROUPS_V2: SampleGroupV2[] = [
  {
    id: "00000000-0000-4000-8800-000000000001", number: 1, name: "Paralayang", slug: "paralayang",
    members: makeMembers(0), missionDone: 4, missionPoints: 320,
    scores: { gts: 836, karaoke: 923, bingo: 1125, wahana: 655, misi: 320, adjustment: 0 },
  },
  {
    id: "00000000-0000-4000-8800-000000000002", number: 2, name: "Jodipan", slug: "jodipan",
    members: makeMembers(1), missionDone: 3, missionPoints: 160,
    scores: { gts: 790, karaoke: 868, bingo: 980, wahana: 682, misi: 160, adjustment: 0 },
  },
  {
    id: "00000000-0000-4000-8800-000000000003", number: 3, name: "Tugu", slug: "tugu",
    members: makeMembers(2), missionDone: 5, missionPoints: 240,
    scores: { gts: 912, karaoke: 982, bingo: 1210, wahana: 826, misi: 240, adjustment: 0 },
  },
  {
    id: "00000000-0000-4000-8800-000000000004", number: 4, name: "Kayutangan", slug: "kayutangan",
    members: makeMembers(3), missionDone: 3, missionPoints: 200,
    scores: { gts: 760, karaoke: 807, bingo: 940, wahana: 703, misi: 170, adjustment: 30 },
  },
  {
    id: "00000000-0000-4000-8800-000000000005", number: 5, name: "Cangar", slug: "cangar",
    members: makeMembers(4), missionDone: 2, missionPoints: 130,
    scores: { gts: 720, karaoke: 802, bingo: 910, wahana: 762, misi: 130, adjustment: 0 },
  },
  {
    id: "00000000-0000-4000-8800-000000000006", number: 6, name: "Coban Rondo", slug: "coban-rondo",
    members: makeMembers(5), missionDone: 7, missionPoints: 460,
    scores: { gts: 880, karaoke: 836, bingo: 1120, wahana: 638, misi: 430, adjustment: 30 },
  },
];

export const groupTotalScore = (g: SampleGroupV2) =>
  g.scores.gts + g.scores.karaoke + g.scores.bingo + g.scores.wahana + g.scores.misi + g.scores.adjustment;

export const RANK_BONUS_POINTS = [3000, 2600, 2200, 1800, 1400, 1000] as const;

export const SAMPLE_MISSIONS_KELOMPOK = [
  { id: "mk-1", theme: "Seru bareng kelompok", title: "Foto kelompok lengkap", description: "Foto bersama seluruh anggota kelompok di Kota Batu.", points: 90, status: "done" as const, maxAttempts: 3, attempts: 1 },
  { id: "mk-2", theme: "Seru bareng kelompok", title: "Sate pertama di Batu", description: "Abadikan momen makan sate pertama bersama tim.", points: 40, status: "pending" as const, maxAttempts: 2, attempts: 1 },
  { id: "mk-3", theme: "Seru bareng kelompok", title: "Pagi sejuk di Batu", description: "Foto pagi hari bersama minimal 3 anggota kelompok.", points: 40, status: "todo" as const, maxAttempts: 2, attempts: 0 },
  { id: "mk-4", theme: "Kenalan lintas kelompok", title: "Tiga kelompok satu foto", description: "Ajak anggota dari dua kelompok lain berfoto bersama.", points: 90, status: "rejected" as const, maxAttempts: 3, attempts: 1, note: "Pastikan ada perwakilan dari 3 kelompok berbeda." },
  { id: "mk-5", theme: "Kenalan lintas kelompok", title: "Teman sebangku di kereta", description: "Swafoto bersama teman sebangku selama perjalanan.", points: 50, status: "done" as const, maxAttempts: 2, attempts: 1 },
  { id: "mk-6", theme: "Kenalan lintas kelompok", title: "Teman sekamar", description: "Foto santai bersama teman sekamar di hotel.", points: 30, status: "done" as const, maxAttempts: 2, attempts: 1 },
  { id: "mk-7", theme: "Sapa BOD dan panitia", title: "Foto bareng BOD", description: "Berfoto bersama BOD saat sesi senggang.", points: 150, status: "done" as const, maxAttempts: 3, attempts: 1 },
  { id: "mk-8", theme: "Sapa BOD dan panitia", title: "Terima kasih panitia", description: "Foto bersama salah satu panitia acara.", points: 30, status: "todo" as const, maxAttempts: 2, attempts: 0 },
  { id: "mk-9", theme: "Jelajah Batu", title: "Jajan khas Batu", description: "Foto jajanan khas Kota Batu pilihan kelompok.", points: 60, status: "todo" as const, maxAttempts: 2, attempts: 0 },
  { id: "mk-10", theme: "Jelajah Batu", title: "Alun-Alun Batu", description: "Abadikan foto di area Alun-Alun Kota Batu.", points: 40, status: "pending" as const, maxAttempts: 2, attempts: 1 },
  { id: "mk-11", theme: "Jelajah Batu", title: "Oleh-oleh UMKM lokal", description: "Foto bersama produk UMKM lokal Batu.", points: 40, status: "todo" as const, maxAttempts: 2, attempts: 0 },
  { id: "mk-12", theme: "Award Night", title: "Kru Mission Tomorrow", description: "Foto tim saat Award Night dimulai pukul 18.00.", points: 80, status: "locked" as const, maxAttempts: 2, attempts: 0 },
  { id: "mk-13", theme: "Award Night", title: "Satu meja Award Night", description: "Foto kebersamaan satu meja di Award Night.", points: 60, status: "locked" as const, maxAttempts: 2, attempts: 0 },
] as const;

export const SAMPLE_MISSIONS_MANDIRI = [
  { id: "mm-1", theme: "Kenalan dan gaya", title: "Tugu apel", description: "Swafoto di dekat ikon apel Kota Batu.", points: 60, status: "done" as const, maxAttempts: 3, attempts: 1 },
  { id: "mm-2", theme: "Kenalan dan gaya", title: "Pose plank 30 detik", description: "Foto tantangan plank bersama saksi satu rekan.", points: 50, status: "done" as const, maxAttempts: 2, attempts: 1 },
  { id: "mm-3", theme: "Kenalan dan gaya", title: "Gaya terbaik pagi ini", description: "Foto outfit terbaikmu sebelum sesi dimulai.", points: 50, status: "todo" as const, maxAttempts: 1, attempts: 0 },
  { id: "mm-4", theme: "Jelajah sendiri", title: "Kopi hangat Batu", description: "Foto minuman hangat favoritmu di udara sejuk.", points: 60, status: "done" as const, maxAttempts: 1, attempts: 1 },
  { id: "mm-5", theme: "Jelajah sendiri", title: "Sudut taman hotel", description: "Temukan sudut hijau paling tenang di hotel.", points: 50, status: "todo" as const, maxAttempts: 1, attempts: 0 },
  { id: "mm-6", theme: "Jelajah sendiri", title: "Catatan Shaping Tomorrow", description: "Foto catatan singkat harapanmu di tahun 2027.", points: 60, status: "todo" as const, maxAttempts: 1, attempts: 0 },
] as const;

export const SAMPLE_WEATHER_BATU = {
  location: "Kota Batu",
  currentTemp: 21,
  condition: "Berawan ringan",
  code: 2,
  low: 18,
  high: 25,
  humidity: 78,
  windKmh: 11,
  uvIndex: 6,
  sunrise: "05.18",
  sunset: "17.48",
  updatedAt: "08.20",
  hourly: [
    { time: "07.00", temp: 19, condition: "Cerah berawan", rainPct: 10 },
    { time: "09.00", temp: 22, condition: "Cerah berawan", rainPct: 15 },
    { time: "11.00", temp: 24, condition: "Berawan", rainPct: 20 },
    { time: "13.00", temp: 25, condition: "Berawan", rainPct: 30 },
    { time: "15.00", temp: 23, condition: "Hujan ringan", rainPct: 55 },
    { time: "17.00", temp: 20, condition: "Hujan ringan", rainPct: 60 },
    { time: "19.00", temp: 19, condition: "Berawan", rainPct: 25 },
    { time: "21.00", temp: 18, condition: "Sejuk berawan", rainPct: 15 },
  ],
} as const;

export const SAMPLE_GTS_SESSIONS = [
  {
    id: "gts-1",
    title: "Sesi 1 · Berangkat",
    scheduleHint: "Setelah kereta berangkat",
    exampleWindow: "10.30 sampai 11.30",
    status: "open" as const,
    levels: [
      { level: 1, label: "Tingkat 1", grid: 4, targetSec: 60, pointsFast: 45, pointsSlow: 27, guessBonus: 50, answer: "Alun-Alun Kota Batu", options: ["Alun-Alun Kota Batu", "Taman Selecta", "Coban Talun", "Bukit Paralayang"] },
      { level: 2, label: "Tingkat 2", grid: 5, targetSec: 120, pointsFast: 60, pointsSlow: 36, guessBonus: 50, answer: "Bukit Paralayang", options: ["Bukit Paralayang", "Museum Angkut", "Gunung Panderman", "Cangar"] },
      { level: 3, label: "Tingkat 3", grid: 6, targetSec: 180, pointsFast: 85, pointsSlow: 51, guessBonus: 50, answer: "Coban Rondo", options: ["Coban Rondo", "Coban Putri", "Sumber Maron", "Pantai Balekambang"] },
      { level: 4, label: "Tingkat 4", grid: 7, targetSec: 300, pointsFast: 110, pointsSlow: 66, guessBonus: 50, answer: "Batu Night Spectacular", options: ["Batu Night Spectacular", "Jatim Park 1", "Jatim Park 2", "Eco Green Park"] },
      { level: 5, label: "Bonus", grid: 8, targetSec: 480, pointsFast: 30, pointsSlow: 18, guessBonus: 20, answer: "Museum Angkut", options: ["Museum Angkut", "Batu Love Garden", "Predator Fun Park", "Selecta"] },
    ],
  },
  {
    id: "gts-2",
    title: "Sesi 2 · Menjelang tiba",
    scheduleHint: "Sekitar 1 jam sebelum tiba",
    exampleWindow: "15.30 sampai 16.30",
    status: "upcoming" as const,
    levels: [
      { level: 1, label: "Tingkat 1", grid: 4, targetSec: 60, pointsFast: 45, pointsSlow: 27, guessBonus: 50, answer: "Taman Selecta", options: ["Taman Selecta", "San Terra", "Songgoriti", "Batu Love Garden"] },
      { level: 2, label: "Tingkat 2", grid: 5, targetSec: 120, pointsFast: 60, pointsSlow: 36, guessBonus: 50, answer: "Jatim Park 1", options: ["Jatim Park 1", "Jatim Park 3", "BNS", "Flora Wisata"] },
      { level: 3, label: "Tingkat 3", grid: 6, targetSec: 180, pointsFast: 85, pointsSlow: 51, guessBonus: 50, answer: "Pemandian Cangar", options: ["Pemandian Cangar", "Air Panas Songgoriti", "Coban Rais", "Sumber Sirah"] },
      { level: 4, label: "Tingkat 4", grid: 7, targetSec: 300, pointsFast: 110, pointsSlow: 66, guessBonus: 50, answer: "Batu Love Garden", options: ["Batu Love Garden", "Selecta", "Museum Tubuh", "Kampung Lumbung"] },
      { level: 5, label: "Bonus", grid: 8, targetSec: 480, pointsFast: 30, pointsSlow: 18, guessBonus: 20, answer: "Coban Talun", options: ["Coban Talun", "Coban Rondo", "Coban Rais", "Coban Jahe"] },
    ],
  },
];

export type BingoCategory = "Rides" | "Arcade" | "Landmark" | "Chill";
export type BingoCellSample = {
  id: string;
  row: number;
  col: number;
  category: BingoCategory;
  title: string;
  points: number;
  status: "sah" | "ditinjau" | "ulangi" | "kosong";
  attempts?: number;
  maxAttempts?: number;
  note?: string;
};

/** Night Bingo: Malam Hari 2 (Rabu 6 Jan 2027, 19.30 sampai 21.00, Batu Night Spectacular). */
export const SAMPLE_BINGO_SCHEDULE = {
  day: "Rab 6 Jan",
  label: "Malam Hari 2 · Rab 6 Jan · BNS · 19.30 sampai 21.00",
  venue: "Batu Night Spectacular",
  lat: -7.8965741,
  lng: 112.5345361,
} as const;

export const SAMPLE_BINGO_CELLS: BingoCellSample[] = [
  { id: "b-01", row: 0, col: 0, category: "Rides", title: "Bianglala berputar", points: 150, status: "sah" },
  { id: "b-02", row: 0, col: 1, category: "Arcade", title: "Tantangan basket arcade", points: 125, status: "sah" },
  { id: "b-03", row: 0, col: 2, category: "Landmark", title: "Lampion taman utama", points: 100, status: "sah" },
  { id: "b-04", row: 0, col: 3, category: "Chill", title: "Cokelat hangat malam", points: 75, status: "sah" },
  { id: "b-05", row: 1, col: 0, category: "Arcade", title: "Balap mobil dua orang", points: 125, status: "ditinjau" },
  { id: "b-06", row: 1, col: 1, category: "Landmark", title: "Gerbang masuk BNS", points: 100, status: "sah" },
  { id: "b-07", row: 1, col: 2, category: "Chill", title: "Foto bangku lampu", points: 75, status: "kosong" },
  { id: "b-08", row: 1, col: 3, category: "Rides", title: "Sepeda udara malam", points: 150, status: "ulangi", attempts: 2, maxAttempts: 5, note: "Foto kurang terang, silakan ulangi dekat lampu wahana." },
  { id: "b-09", row: 2, col: 0, category: "Landmark", title: "Taman lampion hati", points: 100, status: "kosong" },
  { id: "b-10", row: 2, col: 1, category: "Chill", title: "Jajanan malam pilihan", points: 75, status: "sah" },
  { id: "b-11", row: 2, col: 2, category: "Rides", title: "Kursi terbang", points: 150, status: "kosong" },
  { id: "b-12", row: 2, col: 3, category: "Arcade", title: "Capitan boneka", points: 125, status: "kosong" },
  { id: "b-13", row: 3, col: 0, category: "Chill", title: "Swafoto bareng tim", points: 75, status: "kosong" },
  { id: "b-14", row: 3, col: 1, category: "Rides", title: "Rumah kaca", points: 150, status: "kosong" },
  { id: "b-15", row: 3, col: 2, category: "Arcade", title: "Lempar gelang", points: 125, status: "kosong" },
  { id: "b-16", row: 3, col: 3, category: "Landmark", title: "Air mancur menari", points: 100, status: "kosong" },
];

export type KaraokeScreenMode = "tim" | "jadwal" | "vs" | "vote" | "selesai" | "jeda";
export type KaraokeBattleSample = {
  id: string;
  order: number;
  day: string;
  groupA: string;
  groupB: string;
  time: string;
  status: "menunggu" | "berlangsung" | "selesai";
};

/** Karaoke Battle: Malam Hari 1 (Selasa 5 Jan 2027, 19.30 sampai 21.00). */
export const SAMPLE_KARAOKE_BATTLES: KaraokeBattleSample[] = [
  { id: "krk-1", order: 1, day: "Sel 5 Jan", groupA: "Tugu", groupB: "Cangar", time: "19.30", status: "selesai" },
  { id: "krk-2", order: 2, day: "Sel 5 Jan", groupA: "Jodipan", groupB: "Paralayang", time: "19.50", status: "berlangsung" },
  { id: "krk-3", order: 3, day: "Sel 5 Jan", groupA: "Kayutangan", groupB: "Coban Rondo", time: "20.10", status: "menunggu" },
];

export type WahanaTier = "Ekstrem" | "Adrenalin" | "Seru" | "Santai";
export type WahanaRideSample = {
  id: string;
  name: string;
  tier: WahanaTier;
  points: number;
  heightReq: string;
  active: boolean;
  slotsTotal: number;
  slotsTaken: number;
  reserve?: boolean;
};

export const SAMPLE_WAHANA_RIDES: WahanaRideSample[] = [
  { id: "w-01", name: "Himalaya Coaster", tier: "Ekstrem", points: 300, heightReq: "Min 135 cm", active: true, slotsTotal: 3, slotsTaken: 2 },
  { id: "w-02", name: "Superman Coaster", tier: "Ekstrem", points: 300, heightReq: "Min 140 cm", active: true, slotsTotal: 3, slotsTaken: 1 },
  { id: "w-03", name: "Sky Swinger", tier: "Ekstrem", points: 300, heightReq: "Min 130 cm", active: true, slotsTotal: 3, slotsTaken: 0 },
  { id: "w-04", name: "Volcano Coaster", tier: "Adrenalin", points: 220, heightReq: "Min 125 cm", active: true, slotsTotal: 3, slotsTaken: 1 },
  { id: "w-05", name: "Flying Tornado", tier: "Adrenalin", points: 220, heightReq: "Min 130 cm", active: true, slotsTotal: 3, slotsTaken: 0 },
  { id: "w-06", name: "Pendulum 360", tier: "Adrenalin", points: 220, heightReq: "Min 135 cm", active: true, slotsTotal: 3, slotsTaken: 2 },
  { id: "w-07", name: "Enterprise", tier: "Adrenalin", points: 220, heightReq: "Min 120 cm", active: true, slotsTotal: 3, slotsTaken: 0 },
  { id: "w-08", name: "Galeri Etnik", tier: "Seru", points: 150, heightReq: "Semua tinggi", active: true, slotsTotal: 3, slotsTaken: 1 },
  { id: "w-09", name: "Dragon Coaster", tier: "Seru", points: 150, heightReq: "Min 110 cm", active: true, slotsTotal: 3, slotsTaken: 0 },
  { id: "w-10", name: "Bumper Car", tier: "Seru", points: 150, heightReq: "Min 110 cm", active: true, slotsTotal: 3, slotsTaken: 1 },
  { id: "w-11", name: "Rumah Adat Madura", tier: "Santai", points: 100, heightReq: "Semua tinggi", active: true, slotsTotal: 3, slotsTaken: 2 },
  { id: "w-12", name: "Science Center", tier: "Santai", points: 100, heightReq: "Semua tinggi", active: false, slotsTotal: 3, slotsTaken: 0 },
  { id: "w-13", name: "Taman Fisika", tier: "Santai", points: 100, heightReq: "Semua tinggi", active: true, slotsTotal: 3, slotsTaken: 0 },
  { id: "w-14", name: "Taman Sejarah", tier: "Santai", points: 100, heightReq: "Semua tinggi", active: true, slotsTotal: 3, slotsTaken: 0, reserve: true },
];

export const SAMPLE_VOTE_SESSIONS = [
  { id: "vt-1", title: "Kostum terbaik", description: "Pilih kostum paling kreatif malam Award Night.", status: "dibuka" as const, durationMin: 10, votersCount: 41, totalVoters: 60, options: ["Tim Paralayang", "Tim Jodipan", "Tim Tugu", "Tim Kayutangan", "Tim Cangar", "Tim Coban Rondo"] },
  { id: "vt-2", title: "Foto terbaik", description: "Apresiasi karya foto paling berkesan selama acara.", status: "selesai" as const, durationMin: 10, votersCount: 56, totalVoters: 60, options: ["Senja di Batu", "Kereta Pagi", "Tawa di BNS"] },
  { id: "vt-3", title: "Ide terbaik", description: "Gagasan paling berdampak dari sesi lintas tim.", status: "menunggu" as const, durationMin: 10, votersCount: 0, totalVoters: 60, options: ["Karya A", "Karya B", "Karya C"] },
];

export const SAMPLE_WRAPPED_RANI = {
  name: "Rani",
  groupName: "Paralayang",
  groupNumber: 1,
  photosTaken: 8,
  sessionsSpread: 4,
  sessionsAttended: 14,
  sessionsTotal: 16,
  firstSession: "Guess the Spot · Sesi 1 · Sel 5 Jan 10.31",
  lastSession: "Debrief · Jum 8 Jan · 07.02",
  favoriteSession: "Opening dan introduction · 2 foto dan 12 reaksi darimu",
  busiestDay: "Hari 2 · Rab, 6 Jan",
  mosaicFilled: 842,
  mosaicTotal: 1200,
  carbonKg: 129,
  carbonAverageKg: 130,
  personalBreakdown: {
    misiMandiri: 170,
    fotoMomen: 18,
    guessTheSpot: 862,
    wahana: 370,
  },
  groupMissionPoints: 320,
  groupRankPoints: 2200,
  groupSize: 10,
  groupRank: 3,
  groupTotalScore: 3859,
  bodNote: "Terima kasih sudah ikut membentuk hari esok bersama di Kota Batu. Sampai jumpa di langkah berikutnya.",
} as const;

export const SAMPLE_INTERN_TASKS = [
  { id: "it-1", time: "07.30", end: "08.00", title: "Siapkan tablet absen wajah", place: "Pintu Aula Utama", done: true },
  { id: "it-2", time: "08.00", end: "12.00", title: "Dokumentasi Pemaparan departemen", place: "Aula Utama", done: false },
  { id: "it-3", time: "13.00", end: "14.00", title: "Bantu pendataan jejak karbon", place: "Meja Panitia", done: false },
  { id: "it-4", time: "19.30", end: "21.00", title: "Kru Night Bingo (Malam Hari 2)", place: "Batu Night Spectacular", done: false },
];

export const SAMPLE_MOMEN_COMMENTS = [
  { id: "c-1", author: "Dimas", time: "10.05", body: "Suasana gerbong pagi ini ramai sekali." },
  { id: "c-2", author: "Sari", time: "10.07", body: "Siap lanjut foto di Stasiun Malang nanti sore.", replyTo: "Dimas" },
];
