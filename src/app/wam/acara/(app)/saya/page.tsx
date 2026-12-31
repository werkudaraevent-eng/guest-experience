import { SayaScreen } from "@/components/main-wam/peserta/saya/SayaScreen";
import { KeepScreen } from "@/components/main-wam/shell";
import { profileLine, roomRow } from "@/lib/main-wam/peserta/saya";
import { moduleAllows } from "@/lib/main-wam/access";
import { t } from "@/lib/main-wam/i18n";
import { moduleOn } from "@/lib/main-wam/modules";
import { isNavigator } from "@/lib/main-wam/navigator";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { ownCard } from "@/lib/server/main-wam/kuis/alias";
import { missionSettings, pointTotals } from "@/lib/server/main-wam/misi/read";
import { hotelGuideName } from "@/lib/server/main-wam/tempat";
import { readLang } from "@/lib/server/main-wam/lang";
import { loadCarbonAdmin } from "@/lib/server/main-wam/admin/carbon";

export const dynamic = "force-dynamic";
/** A tap within a minute shows it without asking the server (KeepScreen, `freshFor`), unless this phone saved something (a photo) or the panitia changed something. */
export const unstable_dynamicStaleTime = 60;
export const metadata = { title: "Saya · WAM", robots: { index: false } };

/** P05 Saya (BOD: P05B; panitia: P05). Owner A (peserta); the gate first. There is no QR of one's own in Main WAM, so no "QR saya" row. */
export default async function SayaPage() {
  const context = await requireMainWamPage(mainWamPath.me);
  const { viewer, settings } = context;
  const lang = await readLang();
  // Navigator WAM: their role where the job title goes, and no points (they earn none).
  const navigator = isNavigator(viewer);
  // Tokoh (the questionnaire card's, as the quiz uses it) and the points: only what is really there; nothing is made up.
  const isBod = viewer.roles.includes("bod");
  const [own, totals, misiCfg, carbonData, hotel] = await Promise.all([
    ownCard(viewer.id),
    !navigator && moduleAllows(viewer, "misi", settings.modules) ? pointTotals().catch(() => null) : null,
    missionSettings().catch(() => null),
    isBod && !navigator ? loadCarbonAdmin().catch(() => null) : null,
    hotelGuideName(),
  ]);
  // The tokoh line belongs to the quiz (its module); the card itself is the questionnaire's and shows either way.
  const alias = moduleOn(settings.modules, "kuis") ? own.alias : null;
  return <KeepScreen freshFor={unstable_dynamicStaleTime * 1000}><SayaScreen name={viewer.name} fullName={viewer.fullName} line={profileLine({ department: viewer.department, position: navigator ? t(lang, "navigator.label") : undefined })} photo={viewer.photo}
    room={viewer.room ? roomRow(viewer.room, lang) : null} carbon={moduleOn(settings.modules, "karbon")} map={moduleOn(settings.modules, "peta")} mosaic={moduleOn(settings.modules, "mozaik")} hotel={hotel}
    figure={alias ? { name: alias.alias, persona: alias.persona, colors: alias.colors } : null}
    card={own.card}
    points={totals?.migrated ? totals.data.get(viewer.id)?.points ?? 0 : null}
    groupName={viewer.group?.name ?? null}
    groupSize={viewer.group?.size ?? null}
    isCommittee={viewer.roles.includes("panitia")}
    isBod={isBod}
    bodCarbonKg={carbonData?.total?.kg ?? null}
    rankingOpen={misiCfg?.leaderboardOpen ?? false}
    navigator={navigator}
    demo={viewer.demo?.canSwitch ? viewer.demo.role : null} /></KeepScreen>;
}
