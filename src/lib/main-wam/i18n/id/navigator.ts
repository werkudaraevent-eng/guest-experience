/*
 * Navigator WAM (23 Des 2026): tampilan khusus intern. Kunci `navigator.*`. Nama di layar selalu
 * "Navigator WAM", tidak pernah "Kru" atau "Intern". en/navigator.ts memuat kunci yang sama.
 * Agen per bagian menambah kuncinya sendiri di berkas ini: Beranda dan Saya (A), Catatanku dan Cemilan (B),
 * Bantu isi jejak karbon (C). Jangan memotong teks: semua kalimat dibungkus, tidak pernah diberi elipsis.
 */
export const idNavigator = {
  "navigator.label": "Navigator WAM",
  "navigator.screen.snacks": "Cemilan peserta",
  "navigator.screen.carbon": "Bantu isi jejak karbon",
  // Beranda dan Saya (A).
  "navigator.home.snacksSub": "Rekap dan favorit tiap peserta",
  "navigator.home.carbonSub": "Untuk peserta yang belum mengisi",
  "navigator.home.photoNote": "Foto yang kamu posting tampil di Momen untuk semua orang, tanpa poin.",
  "navigator.photo.hint": "Foto Navigator tidak dapat poin. Fotomu tetap tampil di Timeline dan Galeri.",
};
