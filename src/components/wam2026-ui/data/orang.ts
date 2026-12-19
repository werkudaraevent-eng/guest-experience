import type { Departemen, IdKelompok, Jabatan, Kelompok, Orang, Peran, SeksiPanitia } from "./types";

/*
 * Kelompok dan tokoh fiktif. Sumber: desain 18 Kelompok (nama, nomor, lencana, jumlah pimpinan) dan
 * TABEL TOKOH di prep9ai-b/RENCANA-9ai-b.md. Nama yang tidak ada di tabel adalah tambahan fiktif supaya
 * tiap kelompok berisi 10 orang (6 x 10 = 60 peserta). Tidak ada nama asli peserta.
 */

export const KELOMPOK: Kelompok[] = [
  { id: "paralayang", nomor: 1, nama: "Paralayang", warnaToken: "primary", warnaHex: "#CC3206", bentuk: "bulat", pimpinan: 5 },
  { id: "jodipan", nomor: 2, nama: "Jodipan", warnaToken: "honorable-blue", warnaHex: "#1551A0", bentuk: "kotak", pimpinan: 5 },
  { id: "tugu", nomor: 3, nama: "Tugu", warnaToken: "burgundy", warnaHex: "#9A273D", bentuk: "lengkung", pimpinan: 5 },
  { id: "kayutangan", nomor: 4, nama: "Kayutangan", warnaToken: "success", warnaHex: "#1B6E45", bentuk: "bulat", pimpinan: 5 },
  { id: "cangar", nomor: 5, nama: "Cangar", warnaToken: "warning", warnaHex: "#975700", bentuk: "kotak", pimpinan: 4 },
  { id: "coban-rondo", nomor: 6, nama: "Coban Rondo", warnaToken: "electric-magenta", warnaHex: "#DD1A7E", bentuk: "lengkung", pimpinan: 4 },
];

type Baris = [id: string, nama: string, panggilan: string, departemen: Departemen | null, jabatan: Jabatan | null, extra?: Partial<Orang>];

function orang(kelompok: IdKelompok | null, [id, nama, panggilan, departemen, jabatan, extra]: Baris): Orang {
  return { id, nama, panggilan, inisial: panggilan.charAt(0).toUpperCase(), departemen, jabatan, kelompok, peranLain: [], ...extra };
}

const panitia = (seksi: SeksiPanitia, admin = false): Partial<Orang> => ({ peranLain: admin ? ["panitia", "admin"] : ["panitia"], seksi });

const ANGGOTA: Record<IdKelompok, Baris[]> = {
  // Urutan Paralayang sama dengan daftar Kelompokku di desain (Rani dulu).
  paralayang: [
    ["rani", "Rani Wijaya", "Rani", "Kreatif", "Staf", { posisi: "Creative Designer", kamar: "214", temanSekamar: "sari" }],
    ["bagas", "Bagas Aji", "Bagas", "Finance", "HOD"],
    ["dimas", "Dimas", "Dimas", "IT", "Staf"],
    ["sari", "Sari Rahma", "Sari", "HR", "Staf", { kamar: "214", temanSekamar: "rani" }],
    ["bima", "Bima", "Bima", "Operasional", "Staf"],
    ["nanda", "Nanda", "Nanda", "Sales", "Staf", { kamar: "220" }],
    ["raka", "Raka", "Raka", "Event", "Leader"],
    ["hendra", "Hendra", "Hendra", "Operasional", "HOD"],
    ["nadia", "Nadia", "Nadia", "Sales", "Leader"],
    ["fajar", "Fajar", "Fajar", "Manajemen", "GM", { catatan: "Tidak ikut (rapat)" }],
  ],
  jodipan: [
    ["ayu", "Ayu", "Ayu", "HR", "Staf"],
    ["citra", "Citra", "Citra", "Sales", "Leader"],
    ["eko", "Eko Wira", "Eko", "Event", "HOD"],
    ["gilang", "Gilang", "Gilang", "IT", "Staf"],
    ["wulan", "Wulan", "Wulan", "HR", "Staf"],
    ["indra", "Indra", "Indra", "Finance", "Leader"],
    ["maya", "Maya Tika", "Maya", "Kreatif", "Staf"],
    ["arga", "Arga", "Arga", "Operasional", "Leader"],
    ["sinta", "Sinta", "Sinta", "Sales", "Staf"],
    ["teddy", "Teddy", "Teddy", "Manajemen", "GM"],
  ],
  tugu: [
    ["dewi", "Dewi Lestari", "Dewi", "Kreatif", "Staf"],
    ["galih", "Galih Saputra", "Galih", "Operasional", "Leader", { ...panitia("Koordinator", true), kamar: "318", temanSekamar: "reza" }],
    ["reza", "Reza", "Reza", "Event", "Leader", { ...panitia("Acara"), kamar: "318", temanSekamar: "galih" }],
    ["rangga", "Rangga", "Rangga", "IT", "Staf"],
    ["kirana", "Kirana", "Kirana", "HR", "HOD"],
    ["salsa", "Salsa", "Salsa", "Finance", "Staf"],
    ["joko", "Joko", "Joko", "Sales", "HOD"],
    ["budi", "Budi Kusuma", "Budi", "Operasional", "Staf"],
    ["lukman", "Lukman", "Lukman", "Manajemen", "GM"],
    ["vina", "Vina", "Vina", "Kreatif", "Staf"],
  ],
  kayutangan: [
    ["putra", "Putra", "Putra", "Sales", "Staf"],
    ["nina", "Nina Tika", "Nina", "Kreatif", "Staf"],
    ["hana", "Hana", "Hana", "Kreatif", "Leader", panitia("Kamar")],
    ["yudha", "Yudha", "Yudha", "Finance", "Leader", panitia("Admin", true)],
    ["tiara", "Tiara", "Tiara", "Sales", "Staf", panitia("Tanpa seksi")],
    ["dedi", "Dedi", "Dedi", "Operasional", "HOD", panitia("Acara")],
    ["dian", "Dian", "Dian", "HR", "Staf", panitia("Tetap")],
    ["bayu", "Bayu", "Bayu", "IT", "HOD"],
    ["sekar", "Sekar", "Sekar", "Event", "Staf"],
    ["harun", "Harun", "Harun", "Manajemen", "GM"],
  ],
  cangar: [
    ["laras", "Laras Wati", "Laras", "Operasional", "Staf"],
    ["rina", "Rina", "Rina", "Finance", "Staf"],
    ["putri", "Putri", "Putri", "Sales", "Leader"],
    ["ardi", "Ardi", "Ardi", "IT", "Staf"],
    ["mega", "Mega", "Mega", "HR", "Leader"],
    ["fikri", "Fikri", "Fikri", "Event", "HOD"],
    ["rosa", "Rosa", "Rosa", "Kreatif", "Staf"],
    ["tomi", "Tomi", "Tomi", "Operasional", "Staf"],
    ["ratna", "Ratna", "Ratna", "Finance", "HOD"],
    ["irfan", "Irfan", "Irfan", "Sales", "Staf"],
  ],
  "coban-rondo": [
    ["yoga", "Yoga", "Yoga", "Sales", "Staf"],
    ["wira", "Wira", "Wira", "Operasional", "Staf"],
    ["andi", "Andi", "Andi", "IT", "Leader"],
    ["febri", "Febri", "Febri", "HR", "Staf"],
    ["rudi", "Rudi", "Rudi", "Finance", "HOD"],
    ["siska", "Siska", "Siska", "Kreatif", "Leader"],
    ["hadi", "Hadi", "Hadi", "Event", "HOD"],
    ["lia", "Lia", "Lia", "Operasional", "Staf"],
    ["nur", "Nur", "Nur", "Sales", "Staf"],
    ["wawan", "Wawan", "Wawan", "Event", "Staf"],
  ],
};

/** 60 peserta: 6 kelompok x 10 orang. Panitia yang juga karyawan ikut di kelompoknya. */
export const PESERTA: Orang[] = KELOMPOK.flatMap((k) => ANGGOTA[k.id].map((b) => orang(k.id, b)));

const luar = (b: Baris, peran: Peran): Orang => {
  const o = orang(null, b);
  return { ...o, peranLain: [peran, ...o.peranLain.filter((p) => p !== peran)] };
};

/** Di luar kelompok dan di luar hitungan 60: BOD, intern, fotografer. */
export const BOD: Orang[] = [luar(["surya", "Pak Surya", "Pak Surya", null, null, { posisi: "Direksi" }], "bod")];
export const INTERN: Orang[] = [
  luar(["tegar", "Tegar Pratama", "Tegar", null, null], "intern"),
  luar(["alya", "Alya", "Alya", null, null], "intern"),
];
export const FOTOGRAFER: Orang[] = [
  luar(["rizky", "Rizky Pratama", "Rizky", null, null], "fotografer"),
  luar(["lina", "Lina Anindita", "Lina", null, null], "fotografer"),
  luar(["arif", "Arif Arsana", "Arif", null, null], "fotografer"),
];

export const SEMUA_ORANG: Orang[] = [...PESERTA, ...BOD, ...INTERN, ...FOTOGRAFER];

/** Panitia: peserta dengan peran panitia (Galih koordinator dan admin, Yudha panitia dan admin). */
export const PANITIA: Orang[] = PESERTA.filter((o) => o.peranLain.includes("panitia"));

export function cariOrang(id: string): Orang {
  const o = SEMUA_ORANG.find((x) => x.id === id);
  if (!o) throw new Error(`Orang tidak ada: ${id}`);
  return o;
}

export function cariKelompok(id: IdKelompok): Kelompok {
  return KELOMPOK.find((k) => k.id === id)!;
}

export function anggotaKelompok(id: IdKelompok): Orang[] {
  return PESERTA.filter((o) => o.kelompok === id);
}

export const isPimpinan = (o: Orang) => o.jabatan === "Leader" || o.jabatan === "HOD" || o.jabatan === "GM";
