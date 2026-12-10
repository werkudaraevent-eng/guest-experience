import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { TvAdminFrame, tvAdminCrumbs, tvAdminLabel } from "@/components/admin/tv/TvAdminFrame";
import { TvSongs } from "@/components/admin/tv/TvSongs";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage } from "@/lib/server/admin-session";
import { SONGS_MIGRATION, songsAdmin } from "@/lib/server/tv/songs";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lirik lagu · Admin TV" };

/** Any admin: the songs of Lirik lagu. Before its migration the page says which one to run. */
export default async function TvAdminSongsPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const data = await songsAdmin();
  return <TvAdminFrame current="lirik">
    <TvSongs initial={data} crumbs={tvAdminCrumbs("lirik")} title={tvAdminLabel("lirik")} migration={SONGS_MIGRATION} />
  </TvAdminFrame>;
}
