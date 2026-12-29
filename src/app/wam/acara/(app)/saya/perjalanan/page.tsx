import { TravelScreen } from "@/components/main-wam/peserta/saya/TravelScreen";
import { KeepScreen } from "@/components/main-wam/shell";
import { directionLabel, travelDirection } from "@/lib/main-wam/peserta/travel";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { readLang } from "@/lib/server/main-wam/lang";
import { loadTravel } from "@/lib/server/main-wam/peserta/saya";

export const dynamic = "force-dynamic";
/** What is here seldom changes: a tap within five minutes shows it without asking the server (KeepScreen, `freshFor`), unless something changed. */
export const unstable_dynamicStaleTime = 300;
export const metadata = { title: "Perjalanan · WAM", robots: { index: false } };

/** L03 Perjalanan: ?arah=pulang opens the way back (else by date). Owner A (peserta); the gate first. */
export default async function TravelPage({ searchParams }: { searchParams: Promise<{ arah?: string | string[] }> }) {
  const { arah } = await searchParams;
  const context = await requireMainWamPage(mainWamPath.travel(arah === "pulang" ? "pulang" : undefined));
  const data = await loadTravel(context);
  const lang = await readLang();
  return <KeepScreen freshFor={unstable_dynamicStaleTime * 1000}><TravelScreen initial={travelDirection(arah, new Date(), context.settings.event)}
    labels={{ berangkat: directionLabel("berangkat", data.trips, lang), pulang: directionLabel("pulang", data.trips, lang) }}
    steps={data.steps} coordinators={data.coordinators} changed={data.changed} migrated={data.migrated} seatMaps={data.seatMaps} /></KeepScreen>;
}
