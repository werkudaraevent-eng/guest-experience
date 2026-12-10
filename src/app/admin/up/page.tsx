import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { UpAdmin } from "@/components/up-admin/UpAdmin";
import { requireAdminPage } from "@/lib/server/admin-session";
import { isSupabaseConfigured } from "@/lib/server/config";
import { siteUrl } from "@/lib/site-url";
import { listAlbums } from "@/lib/server/up/albums";

export const dynamic = "force-dynamic";
export const metadata = { title: "Unggah foto" };

/** Admin Unggah foto (10 Dec 2026): albums with their short address (/up/ctl), settings, QR and everything sent to them. Given on its own grant (galeri, Unggah foto). */
export default async function UpAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const albums = await listAlbums();
  return <AdminShell wide><UpAdmin initial={albums} origin={siteUrl().origin} /></AdminShell>;
}
