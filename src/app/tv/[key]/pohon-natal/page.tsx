import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Snowfall } from "@/components/pra-wam/season/Snowfall";
import { TreeBoardLive } from "@/components/pra-wam/tree/TreeLive";
import { tvApi } from "@/lib/routes";
import { isSupabaseConfigured } from "@/lib/server/config";
import { readWamLook } from "@/lib/server/pra-wam/theme";
import { treeBoard } from "@/lib/server/pra-wam/tree-lighting";
import { screenForKey } from "@/lib/server/pra-wam/tv";
import base from "@/components/pra-wam/pra-wam.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Christmas Tree Lighting", robots: { index: false, follow: false }, referrer: "no-referrer" };

/**
 * An office TV during Christmas Tree Lighting (3 Des 2026): /tv/{address}/pohon-natal, no sign-in,
 * the same address as its board. Every symbol, and once the panitia open the spots, each spot and
 * its people; it asks again every few seconds. In the app's theme, night mode.
 */
export default async function TvTreePage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!isSupabaseConfigured()) notFound();
  if (!(await screenForKey(key).catch(() => null))) notFound();
  const [board, look] = await Promise.all([treeBoard(employeeId => tvApi.treePhoto(key, employeeId)), readWamLook()]);
  return <div data-wam-look={look} data-wam-theme="dark" style={{ display: "contents" }}><div className={base.app}>
    <TreeBoardLive initial={board} feedUrl={tvApi.tree(key)} />
    <Snowfall tv apples />
  </div></div>;
}
