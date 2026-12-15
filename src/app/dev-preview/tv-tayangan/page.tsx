import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TvAdminFrame, tvAdminCrumbs, tvAdminLabel } from "@/components/admin/tv/TvAdminFrame";
import { TvPlaylist } from "@/components/admin/tv/TvPlaylist";
import { tvAdmin } from "@/lib/server/pra-wam/tv";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pratinjau Tayangan per TV", robots: { index: false } };

/** Local only (15 Dec 2026): Admin TV > Tayangan with the current data, to see the per-TV list without signing in. Read only. */
export default async function DevTvPlaylistPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <TvAdminFrame current="tayangan">
    <TvPlaylist initial={await tvAdmin()} crumbs={tvAdminCrumbs("tayangan")} title={tvAdminLabel("tayangan")} />
  </TvAdminFrame>;
}
