import type { EntriLayar } from "../tipe";
import { LAYAR_KLASEMEN } from "./klasemen/registri";
import { LAYAR_MISI } from "./misi/registri";
import { LAYAR_PENGATURAN } from "./pengaturan/registri";
import { LAYAR_PROFIL } from "./profil/registri";
import { LAYAR_SUBMENU } from "./submenu/registri";
import { LAYAR_UNDANGAN } from "./undangan/registri";

/**
 * Registri area saya: Saya, Pengaturan, Kelompok, Misi, Award Night, Undangan, Klasemen, notifikasi, bantuan.
 * Hanya agen area ini yang mengubah berkas ini. Tiap bagian punya registri sendiri di subfoldernya.
 * Keadaan desain (memuat, offline, galat, sheet terbuka) didaftarkan sebagai sub-path literal,
 * mis. `saya/kamar/memuat`, supaya tiap frame desain bisa dibuka langsung dari indeks.
 */
export const LAYAR_SAYA: EntriLayar[] = [...LAYAR_PROFIL, ...LAYAR_SUBMENU, ...LAYAR_PENGATURAN, ...LAYAR_MISI, ...LAYAR_KLASEMEN, ...LAYAR_UNDANGAN];
