import { BerandaScreen } from "@/components/main-wam/peserta/beranda/BerandaScreen";
import { NavigatorShortcuts } from "@/components/main-wam/peserta/beranda/NavigatorShortcuts";
import { SessionAbsen } from "@/components/main-wam/modul/SessionModule";
import { BerandaMomen } from "@/components/main-wam/momen/BerandaMomen";
import { BerandaMozaik } from "@/components/main-wam/momen/BerandaMozaik";
import { BerandaPeta } from "@/components/main-wam/peta/BerandaPeta";
import { BerandaKlasemen } from "@/components/main-wam/peserta/klasemen/BerandaKlasemen";
import { BerandaCarbon } from "@/components/main-wam/peserta/karbon/BerandaCarbon";
import { BerandaUndanganCard } from "@/components/main-wam/peserta/award-night/BerandaUndanganCard";
import { BerandaWelcomeCard } from "@/components/main-wam/peserta/selamat-datang/BerandaWelcomeCard";
import { BerandaWrappedCard } from "@/components/main-wam/peserta/wrapped/BerandaWrappedCard";
import { moduleOn } from "@/lib/main-wam/modules";
import { isNavigator } from "@/lib/main-wam/navigator";
import { hhmm } from "@/lib/main-wam/peserta/format";
import { mainWamPath } from "@/lib/routes";
import { cardStandings } from "@/lib/server/main-wam/klasemen";
import { photographerNews } from "@/lib/server/main-wam/fotografer/news";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { readLang } from "@/lib/server/main-wam/lang";
import { missionSettings } from "@/lib/server/main-wam/misi/read";
import { newForMe } from "@/lib/server/main-wam/momen/feed";
import { mosaicSummary } from "@/lib/server/main-wam/momen/mosaic";
import { loadCarbon } from "@/lib/server/main-wam/peserta/carbon";
import { loadHome } from "@/lib/server/main-wam/peserta/home";
import { loadPetaForParticipant } from "@/lib/server/main-wam/peta/read";
import { openDueGames } from "@/lib/server/main-wam/gts";
import { mySpecialCards } from "@/lib/server/main-wam/kiriman";
import { TanyaAiAction } from "@/components/main-wam/peserta/tanya/TanyaAi";
import { KeepScreen } from "@/components/main-wam/shell";
import { tanyaRoleOf } from "@/lib/main-wam/tanya";
import { tanyaWamReady } from "@/lib/server/ai/tugas/tanya-wam-ready";

export const dynamic = "force-dynamic";
/** A quick look elsewhere and back costs nothing (KeepScreen), unless this phone saved something or the schedule moved. */
export const unstable_dynamicStaleTime = 30;
export const metadata = { title: "Beranda · WAM", robots: { index: false } };

/**
 * P01/P02 Beranda (panitia's tools are the Panitia tab, K01). Owner A (peserta), see
 * docs/main-wam/KONTRAK.md §6: the gate first, then Sekarang and the contextual card (agen A),
 * BerandaMomen (B) after the contextual card, then Jejak karbon's card (module karbon, everyone).
 * The Sekarang card holds D's SessionAbsen while its absen is open. The greeting and the bell are
 * the frame's. Navigator WAM (23 Dec 2026): the same screen, their shortcuts instead of Klasemen and Mozaik.
 * No Misi card here (owner, 27 Dec 2026): Misi is opened from Saya, "Misi dan poin".
 */
export default async function HomePage() {
  const context = await requireMainWamPage(mainWamPath.home);
  const now = new Date();
  // Navigator WAM: no misi, klasemen, mozaik or voting card; their two shortcuts stand there instead.
  const navigator = isNavigator(context.viewer);
  const mosaic = !navigator && moduleOn(context.settings.modules, "mozaik");
  const misiRead = missionSettings().catch(() => null);
  // The cards below would begin to read only once everything here is there, one after the other: asked now, they find
  // their answer waiting (each is kept for this request by React's cache, so the card's own call is the same read).
  for (const card of [newForMe(context), photographerNews(0), loadPetaForParticipant(), ...(moduleOn(context.settings.modules, "karbon") ? [loadCarbon(context, now)] : []), ...(mosaic ? [mosaicSummary(context, now)] : [])]) card.catch(() => undefined);
  const [data, lang, misiCfg, klasemen, specials, tanya] = await Promise.all([
    loadHome(context, now),
    readLang(),
    misiRead,
    misiRead.then(cfg => (!navigator && cfg?.leaderboardOpen ? cardStandings() : [])).catch(() => []),
    // Kiriman spesial (23 Dec 2026): the room's welcome card, the Undangan Award Night or Wrapped until opened (a due scheduled one goes out first).
    mySpecialCards(context.viewer.id, now).catch(() => []),
    // Tanya AI (24 Dec 2026): its top-bar button shows only while an AI provider is ready and Admin WAM has it on.
    tanyaWamReady(),
    // A game in the train set to open by itself opens for the first one who looks after its time (28 Dec 2026).
    openDueGames(now).catch(() => undefined),
  ]);
  const home = navigator && data.card?.kind === "voting" ? { ...data, card: null } : data;
  return <KeepScreen><>{tanya && <TanyaAiAction role={tanyaRoleOf(context.viewer)} who={context.viewer.name} />}<BerandaScreen data={home} serverNow={now.toISOString()} since={hhmm(now.toISOString(), lang)} slots={{
    absen: data.session ? <SessionAbsen session={data.session} context={context} now={now} home /> : null,
    momen: <BerandaMomen context={context} now={now} mosaic={mosaic ? <BerandaMozaik context={context} now={now} /> : null} />,
    navigator: navigator ? <NavigatorShortcuts /> : null,
    klasemen: navigator ? null : <BerandaKlasemen open={misiCfg?.leaderboardOpen ?? false} groups={klasemen} myGroupId={context.viewer.group?.id ?? null} />,
    carbon: <BerandaCarbon context={context} now={now} />,
    peta: <BerandaPeta context={context} />,
    special: specials.length ? <>{specials.map(card => card.kind === "kamar"
      ? <BerandaWelcomeCard key={card.kind} name={context.viewer.name} href={card.href} />
      : card.kind === "undangan" ? <BerandaUndanganCard key={card.kind} href={card.href} />
      : <BerandaWrappedCard key={card.kind} href={card.href} />)}</> : null,
  }} /></></KeepScreen>;
}
