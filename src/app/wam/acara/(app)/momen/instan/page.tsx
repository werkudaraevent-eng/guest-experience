import { MomenStack } from "@/components/main-wam/momen/MomenStack";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { stackScreen } from "@/lib/server/main-wam/momen/screens";

export const dynamic = "force-dynamic";
export const metadata = { title: "Instan · WAM", robots: { index: false } };

type Search = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Instan: tumpukan foto swipe penuh layar tanpa navigasi bawah, dengan fotonya sendiri; `foto` juga membuka satu posting Timeline. Area B. */
export default async function InstanPage({ searchParams }: { searchParams: Promise<Search> }) {
  const search = await searchParams;
  const context = await requireMainWamPage(mainWamPath.instan({ sesi: one(search.sesi), foto: one(search.foto) }));
  const screen = await stackScreen(context, search, new Date(), { instan: true });
  return <MomenStack key={`${screen.mode}|${screen.session ?? ""}|${one(search.foto) ?? ""}`} {...screen} />;
}
