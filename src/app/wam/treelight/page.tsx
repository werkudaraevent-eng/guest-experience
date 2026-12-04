import { ChevronLeft } from "lucide-react";
import { Snowfall } from "@/components/pra-wam/season/Snowfall";
import { TreeLightingLive } from "@/components/pra-wam/tree/TreeLive";
import { bodOnly } from "@/lib/pra-wam/roles";
import { praWamPath } from "@/lib/routes";
import { requireMemberPage } from "@/lib/server/pra-wam/session";
import { myTree } from "@/lib/server/pra-wam/tree-lighting";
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
  const tree = await myTree(member).catch(() => null);
  return <div className={base.app}>
    {tree
      ? <TreeLightingLive initial={tree} backHref={back} />
      : <main style={{ display: "grid", placeItems: "center", minHeight: "100dvh", padding: 24, textAlign: "center", gap: 16 }}>
        <div style={{ display: "grid", gap: 12, maxWidth: 360 }}>
          <h1 style={{ margin: 0, fontFamily: "var(--pw-display)", fontSize: 22 }}>Belum ada kelompok untukmu</h1>
          <p style={{ margin: 0, color: "var(--pw-muted)" }}>Panitia belum mengacak kelompok, atau kamu tidak ikut Christmas Tree Lighting.</p>
          <a className="button button--secondary" href={back}><ChevronLeft size={18} aria-hidden /> Kembali</a>
        </div>
      </main>}
    <Snowfall apples />
  </div>;
}
