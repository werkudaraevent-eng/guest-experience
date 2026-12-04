import type { Metadata } from "next";
import { Snowfall } from "@/components/pra-wam/season/Snowfall";
import { TreeBoardLive } from "@/components/pra-wam/tree/TreeLive";
import { praWamTreeTvApi, praWamTreeTvPhoto } from "@/lib/routes";
import { requireAdminPage } from "@/lib/server/admin-session";
import { isSupabaseConfigured } from "@/lib/server/config";
import { readWamLook } from "@/lib/server/pra-wam/theme";
import { treeBoard } from "@/lib/server/pra-wam/tree-lighting";
import { notFound } from "next/navigation";
import base from "@/components/pra-wam/pra-wam.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Layar TV · Christmas Tree Lighting", robots: { index: false, follow: false }, referrer: "no-referrer" };

/**
 * The TV board of Christmas Tree Lighting for the panitia (3 Des 2026): the very screen the office
 * TV shows, live, full window, behind the admin sign-in, so it needs no registered TV. It is also
 * shown inside Admin → Christmas Tree Lighting. Later it goes into TV Announcement's playlist.
 */
export default async function AdminTreeTvPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) notFound();
  const [board, look] = await Promise.all([treeBoard(praWamTreeTvPhoto), readWamLook()]);
  return <div data-wam-look={look} data-wam-theme="dark" style={{ display: "contents" }}><div className={base.app}>
    <TreeBoardLive initial={board} feedUrl={praWamTreeTvApi} />
    <Snowfall tv apples />
  </div></div>;
}
