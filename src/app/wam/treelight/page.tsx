import { ChevronLeft } from "lucide-react";
import { Snowfall } from "@/components/pra-wam/season/Snowfall";
import { TreeLightingLive } from "@/components/pra-wam/tree/TreeLive";
import { bodOnly } from "@/lib/pra-wam/roles";
import { praWamPath } from "@/lib/routes";
import { requireMemberPage } from "@/lib/server/pra-wam/session";
import { myTree, treeSessionIds } from "@/lib/server/pra-wam/tree-lighting";
import { songsForSessions } from "@/lib/server/pra-wam/session-songs";
import { SessionSongs } from "@/components/pra-wam/SessionSongs";
import { SessionGroup } from "@/components/pra-wam/SessionGroup";
import { myGroupFor } from "@/lib/server/pra-wam/session-groups";
import base from "@/components/pra-wam/pra-wam.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Christmas Tree Lighting · WAM", robots: { index: false } };

/**
 * Christmas Tree Lighting (3 Des 2026): the wheel as a page of its own, outside the app's frame (no
 * menus, a back button), opened from the session's card. Someone not in the draw gets a short note.
 */
export default async function TreeLightingPage() {
  const member = await requireMemberPage(praWamPath.tree);
  const back = bodOnly(member) ? praWamPath.dashboard : praWamPath.home;
  const ids = await treeSessionIds().catch(() => [] as string[]);
  const [tree, songs, group] = await Promise.all([myTree(member).catch(() => null), songsForSessions(ids).catch(() => []), myGroupFor(ids, member.id).catch(() => null)]);
  return <div className={base.app}>
    {tree
      ? <TreeLightingLive initial={tree} backHref={back} />
      : group || songs.length > 0 ? null : <main style={{ display: "grid", placeItems: "center", minHeight: "100dvh", padding: 24, textAlign: "center", gap: 16 }}>
        <div style={{ display: "grid", gap: 12, maxWidth: 360 }}>
          <h1 style={{ margin: 0, fontFamily: "var(--pw-display)", fontSize: 22 }}>Belum ada kelompok untukmu</h1>
          <p style={{ margin: 0, color: "var(--pw-muted)" }}>Panitia belum mengacak kelompok, atau kamu tidak ikut Christmas Tree Lighting.</p>
          <a className="button button--secondary" href={back}><ChevronLeft size={18} aria-hidden /> Kembali</a>
        </div>
      </main>}
    {/* Lirik lagu (10 Dec 2026) of the Christmas Tree Lighting sessions, under the wheel. */}
    {(songs.length > 0 || group) && <div style={{ position: "relative", zIndex: 2, maxWidth: "30rem", margin: "0 auto", padding: tree ? "0 16px 40px" : "24px 16px 40px" }}>{group && <SessionGroup view={group} />}<SessionSongs songs={songs} /></div>}
    <Snowfall apples />
  </div>;
}
