import "server-only";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

/*
 * Gerbang aplikasi dummy WAM 2026 (19 Des 2026, keputusan pemilik: /wam2026 menampilkan dummy ini).
 * Di produksi sama dengan aplikasi asli: belum masuk diarahkan ke halaman masuk (kembali ke `here`),
 * tidak berhak dapat 404. Di dev lokal, preview Vercel, dan tes tidak ada gerbang.
 * Berlaku juga untuk alamat folder /dev-preview/wam2026-ui, karena layout dan halamannya sama.
 */
export async function gerbangDummy(here: string): Promise<void> {
  if (process.env.VERCEL_ENV !== "production") return;
  await requireMainWamPage(here);
}

/** Alamat /wam2026 untuk segmen layar, dipakai sebagai tujuan kembali sesudah masuk. */
export function alamatDummy(dasar: string, layar: string[] | undefined): string {
  return layar?.length ? `${dasar}/${layar.map(encodeURIComponent).join("/")}` : dasar;
}
