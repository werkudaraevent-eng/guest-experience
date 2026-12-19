import { MomenFeed } from "@/components/main-wam/momen/MomenFeed";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { stackScreen } from "@/lib/server/main-wam/momen/screens";

export const dynamic = "force-dynamic";
export const metadata = { title: "Momen · WAM", robots: { index: false } };

type Search = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Momen: sakelar Timeline (bawaan) atau Instan (tumpukan swipe). Area B. */
export default async function MomenPage({ searchParams }: { searchParams: Promise<Search> }) {
  const search = await searchParams;
  const context = await requireMainWamPage(mainWamPath.moments({ sesi: one(search.sesi), foto: one(search.foto) }));
  const screen = await stackScreen(context, search);
  const initialView = one(search.foto) || one(search.lihat) === "instan" ? "instan" : "timeline";
  return <MomenFeed key={`${screen.mode}|${screen.session ?? ""}|${one(search.foto) ?? ""}`} {...screen} initialView={initialView} />;
}
