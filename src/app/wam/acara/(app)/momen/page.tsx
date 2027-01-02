import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { MomenFeed } from "@/components/main-wam/momen/MomenFeed";
import { KeepScreen } from "@/components/main-wam/shell";
import { parsePhotographerSeen, PHOTOGRAPHER_SEEN_COOKIE } from "@/lib/main-wam/fotografer/seen";
import { mainWamPath } from "@/lib/routes";
import { photographerNews } from "@/lib/server/main-wam/fotografer/news";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { instanPeek } from "@/lib/server/main-wam/momen/instan";
import { stackScreen } from "@/lib/server/main-wam/momen/screens";

export const dynamic = "force-dynamic";
export const metadata = { title: "Momen · WAM", robots: { index: false } };

type Search = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Momen: Timeline bawaan; tautan Instan atau foto tunggal diarahkan ke halaman detail Instan. Area B. */
export default async function MomenPage({ searchParams }: { searchParams: Promise<Search> }) {
  const search = await searchParams;
  const sesi = one(search.sesi);
  const foto = one(search.foto);
  if (foto || one(search.lihat) === "instan") {
    redirect(mainWamPath.instan({ sesi, foto }));
  }
  const context = await requireMainWamPage(mainWamPath.moments({ sesi }));
  const seen = parsePhotographerSeen((await cookies()).get(PHOTOGRAPHER_SEEN_COOKIE)?.value);
  const [screen, peek, news] = await Promise.all([stackScreen(context, search, new Date(), { feedMode: "semua" }), instanPeek(context).catch(() => null), sesi ? null : photographerNews(seen).catch(() => null)]);
  return <KeepScreen><MomenFeed key={`${screen.mode}|${screen.session ?? ""}`} {...screen} peek={peek} news={news} /></KeepScreen>;
}
