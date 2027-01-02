import { Armchair, Bot, Camera, FileUp, Gift, Gamepad2, LayoutDashboard, Leaf, ListChecks, Map as MapIcon, MapPin, ShieldAlert, SlidersHorizontal, Table2, Target, Trophy, Users, UsersRound, Utensils, type LucideIcon } from "lucide-react";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { CONTACTS_VISIBLE } from "@/lib/main-wam/contacts-switch";
import { mainWamAdminPath } from "@/lib/routes";

/*
 * Admin WAM 2026's sections (20 Nov 2026, docs/main-wam/KONTRAK.md §15): the admin of the WAM event
 * itself, its own door apart from Admin Pra WAM (/admin/wam). The menu, Ringkasan and the page titles
 * read this list. A tab-only page (`owner`) sits in the menu under its owner (Isi acara, Modul acara).
 * Its name is WAM_EVENT_ADMIN_LABEL, one constant.
 */
export type WamAcaraSectionKey = "ringkasan" | "pemantau" | "pengaturan" | "panitia"
  | "isi" | "kamar" | "perjalanan" | "panduan" | "info" | "kelompok" | "peserta"
  | "game" | "kuis" | "misi" | "karbon" | "ai" | "operasi" | "fotografer" | "peta" | "kiriman" | "meja" | "makan" | "lab" | "tempat";
export type WamAcaraSection = {
  key: WamAcaraSectionKey;
  label: string;
  /** The menu group; groups show in the order they first appear. */
  group: string;
  href: string;
  icon: LucideIcon;
  /** One line on the Ringkasan card. */
  summary: string;
  /** A page shown as a tab of another section, not as its own menu item. */
  owner?: WamAcaraSectionKey;
};

export const wamAcaraSections: readonly WamAcaraSection[] = [
  { key: "ringkasan", label: "Ringkasan", group: "Ikhtisar", href: mainWamAdminPath.home, icon: LayoutDashboard, summary: "Mode acara, modul yang aktif, dan jalan ke setiap bagian." },
  { key: "pemantau", label: "Pemantau", group: "Ikhtisar", href: mainWamAdminPath.monitor, icon: Table2, summary: "Tabel poin tiap peserta dengan rinciannya, dan tabel semua konten yang mereka kirim." },
  { key: "pengaturan", label: "Pengaturan", group: "Persiapan", href: mainWamAdminPath.settings, icon: SlidersHorizontal, summary: "Mode acara, penguji, modul yang aktif, dan tema WAM 2026." },
  { key: "panitia", label: "Panitia WAM", group: "Persiapan", href: mainWamAdminPath.committee, icon: UsersRound, summary: "Siapa panitia acara WAM, dengan seksinya. Terpisah dari panitia Pra WAM." },
  { key: "isi", label: "Isi acara", group: "Untuk peserta", href: mainWamAdminPath.rundown, icon: ListChecks, summary: "Rundown, kamar, perjalanan, panduan, dan info acara." },
  { key: "kamar", label: "Kamar", group: "Untuk peserta", href: mainWamAdminPath.rooms, icon: ListChecks, summary: "Lantai dan catatan kamar dari pembagian kamar HR.", owner: "isi" },
  { key: "perjalanan", label: "Perjalanan", group: "Untuk peserta", href: mainWamAdminPath.travel, icon: ListChecks, summary: "Kumpul, kereta, shuttle, dan kursi tiap orang.", owner: "isi" },
  { key: "panduan", label: "Panduan", group: "Untuk peserta", href: mainWamAdminPath.guides, icon: ListChecks, summary: "Denah, hotel dan fasilitas, dress code, tata tertib.", owner: "isi" },
  { key: "info", label: "Info acara", group: "Untuk peserta", href: mainWamAdminPath.eventInfo, icon: ListChecks, summary: `Hotel, alamat, check-in/out, ${CONTACTS_VISIBLE ? "kontak panitia, " : ""}tagihan hotel untuk Jejak karbon.`, owner: "isi" },
  { key: "tempat", label: "Tempat dan hotel", group: "Untuk peserta", href: mainWamAdminPath.venues, icon: MapPin, summary: "Deskripsi, alasan, info, dan foto tiap tempat di Agenda, serta isi halaman Info hotel." },
  { key: "kiriman", label: "Kiriman spesial", group: "Untuk peserta", href: mainWamAdminPath.specials, icon: Gift, summary: "Kartu selamat datang di kamar, Undangan Awarding Night, dan WAM 2026 Wrapped: notifikasi, jadwal kirim, dan kartu khusus di Beranda." },
  { key: "meja", label: "Meja Awarding Night", group: "Untuk peserta", href: mainWamAdminPath.awardTables, icon: Armchair, summary: "Meja bundar Awarding Night: BOD di depan, kelompok berdekatan, pindah kursi, dan bagikan otomatis." },
  { key: "makan", label: "Menu makan", group: "Untuk peserta", href: mainWamAdminPath.meals, icon: Utensils, summary: "Vote menu makan Day 1, Day 2, dan Day 4: tampilkan, atur batas waktu, dan lihat siapa memilih apa." },
  { key: "kelompok", label: "Kelompok", group: "Untuk peserta", href: mainWamAdminPath.groups, icon: Users, summary: "6 kelompok (10 orang per kelompok): nama, anggota, dan pemindahan peserta. Intern di luar kelompok." },
  { key: "peserta", label: "Peserta & MBTI", group: "Untuk peserta", href: mainWamAdminPath.participants, icon: UsersRound, summary: "Data peserta lengkap, tipe MBTI, dan jawaban kuesioner Pra WAM untuk Admin dan BOD." },
  { key: "game", label: "Game dan WLM", group: "Untuk peserta", href: mainWamAdminPath.game, icon: Gamepad2, summary: "CRUD Guess the Spot, Guess the Person, Karaoke Night, BNS Bingo Thriller, Jatim Park Time Bank Race, Vote, Kuis live (cadangan), dan kirim poin WLM." },
  { key: "kuis", label: "Kuis live", group: "Untuk peserta", href: mainWamAdminPath.quizzes, icon: Trophy, summary: "Soal, pengendali, tautan layar besar, permainan, dan hasil kuis cadangan indoor.", owner: "game" },
  { key: "lab", label: "AI Lab", group: "Untuk peserta", href: mainWamAdminPath.aiLab, icon: FileUp, summary: "File yang diunggah tiap kelompok, misalnya PPT, dan jam buka tutup unggahnya." },
  { key: "misi", label: "Misi", group: "Untuk peserta", href: mainWamAdminPath.missions, icon: Target, summary: "Misi foto, check-in lokasi, dan sesi; poin, bukti peserta, dan Peringkat." },
  { key: "karbon", label: "Jejak karbon", group: "Untuk peserta", href: mainWamAdminPath.carbon, icon: Leaf, summary: "Total emisi acara, tiap perjalanan, dan berapa peserta sudah mengisi." },
  { key: "ai", label: "Verifikasi AI", group: "Untuk peserta", href: mainWamAdminPath.ai, icon: Bot, summary: "Koneksi kunci AI Super Admin dan System Prompt untuk Misi Foto, BNS Bingo Thriller, dan Jatim Park Time Bank Race. Juga pemakaian AI dan perkiraan biayanya." },
  { key: "operasi", label: "Moderasi & Acara", group: "Untuk peserta", href: mainWamAdminPath.operations, icon: ShieldAlert, summary: "Moderasi Momen/komentar, sakelar ranking & Awarding Night, WAM Wrapped, dan tugas Navigator WAM." },
  { key: "fotografer", label: "Fotografer", group: "Untuk peserta", href: mainWamAdminPath.photographers, icon: Camera, summary: "Foto acara di Galeri aplikasi: fotografer dari luar dengan tautan unggahnya, dan Tim WAM (panitia dan intern)." },
  { key: "peta", label: "Peta sekitar hotel", group: "Untuk peserta", href: mainWamAdminPath.map, icon: MapIcon, summary: "Tempat di sekitar hotel (radius 3 km), titik pusat acara, dan sumber datanya." },
];

export const wamAcaraSection = (key: WamAcaraSectionKey): WamAcaraSection => wamAcaraSections.find(section => section.key === key)!;

/** The menu item that stands for a section: its owner for a tab-only page (kuis → Modul acara), else itself. */
export const wamAcaraMenuKey = (key: WamAcaraSectionKey): WamAcaraSectionKey => wamAcaraSection(key).owner ?? key;

/** The section a path belongs to; a deeper path (one quiz) belongs to its section. */
export function wamAcaraSectionAt(pathname: string): WamAcaraSection {
  const path = pathname.replace(/\/+$/, "");
  return [...wamAcaraSections].sort((a, b) => b.href.length - a.href.length).find(section => path === section.href || path.startsWith(`${section.href}/`)) ?? wamAcaraSections[0];
}

/** The sections grouped for the menu, in order; tab-only pages are left out. */
export function wamAcaraGroups(): { label: string; sections: WamAcaraSection[] }[] {
  const groups: { label: string; sections: WamAcaraSection[] }[] = [];
  for (const section of wamAcaraSections) {
    if (section.owner) continue;
    const group = groups.find(item => item.label === section.group);
    if (group) group.sections.push(section);
    else groups.push({ label: section.group, sections: [section] });
  }
  return groups;
}

/**
 * The breadcrumb of an Admin WAM 2026 page: "Admin WAM 2026 / Untuk peserta / Modul acara / Kuis live",
 * then `extra` steps (one quiz). Every step but the last links back (the group has no page of its own).
 */
export function wamAcaraCrumbs(key: WamAcaraSectionKey, ...extra: (string | { label: string; href?: string })[]): { label: string; href?: string }[] {
  const section = wamAcaraSection(key);
  const menu = wamAcaraSection(wamAcaraMenuKey(key));
  const steps: { label: string; href?: string }[] = [{ label: WAM_EVENT_ADMIN_LABEL, href: wamAcaraSections[0].href }, { label: menu.group }, { label: menu.label, href: menu.href }];
  if (section.owner) steps.push({ label: section.label, href: section.href });
  steps.push(...extra.map(step => typeof step === "string" ? { label: step } : step));
  return steps.map((step, index) => index === steps.length - 1 ? { label: step.label } : step);
}
