import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { AgendaScreen } from "./AgendaScreen";
import { SessionSheet } from "./SessionSheet";
import { isAwardNight } from "@/lib/main-wam/award-session";
import { isLabSession } from "@/lib/main-wam/ai-lab";
import { isPasarSession } from "@/lib/main-wam/pasar";
import { gameOfSession } from "@/lib/main-wam/games";
import { isNavigator } from "@/lib/main-wam/navigator";
import { isOlympicsSession } from "@/lib/main-wam/olympics-session";
import { isRecapGame } from "@/lib/main-wam/rekap";
import { moduleOn } from "@/lib/main-wam/modules";
import { sessionMapLink } from "@/lib/main-wam/peta/session-place";
import { venuesOfPlace } from "@/lib/main-wam/tempat";
import { gatherFor } from "@/lib/main-wam/titik";
import { MyGatherNote } from "@/components/main-wam/titik/MyGatherNote";
import { denahHrefOf } from "@/lib/main-wam/peserta/guides";
import { hhmm } from "@/lib/main-wam/peserta/format";
import { SessionModuleAction } from "@/components/main-wam/modul/SessionModule";
import { SessionPhotos } from "@/components/main-wam/momen/SessionPhotos";
import { mainWamPath } from "@/lib/routes";
import type { MainWamContext } from "@/lib/server/main-wam/gate";
import { lockOf } from "@/lib/server/main-wam/kunci";
import { readLang } from "@/lib/server/main-wam/lang";
import { recapsOnPhones } from "@/lib/server/main-wam/rekap";
import { loadPeta } from "@/lib/server/main-wam/peta/read";
import { loadAgenda, loadSession, tabOfSession } from "@/lib/server/main-wam/peserta/agenda";
import { loadVenues } from "@/lib/server/main-wam/tempat";
import { myGathers } from "@/lib/server/main-wam/titik";
import { pasarAccess } from "@/lib/server/main-wam/pasar";
import { mySpecial } from "@/lib/server/main-wam/kiriman";
import { myAwardPlan } from "@/lib/server/main-wam/meja-award";
import { AwardSeatBox } from "@/components/main-wam/peserta/meja-award/AwardSeat";

/**
 * Detail sesi on the server (P04): the gate first, then the session; drafts and unknown ids are not found. Used by
 * both ways in: the page of its own address (a link, a notification, a reload: `behind`, Agenda of the session's day
 * drawn under the sheet) and the intercepted route inside another screen (Beranda, Agenda, ...: only the sheet, the
 * screen behind stays as it is). Agen D's SessionAbsen and SessionModuleAction and agen B's SessionPhotos come in as
 * slots, the checklist (module Ceklis) as data. Owner A (peserta).
 */
export async function SessionSheetServer({ id, context, behind = false, note = null }: {
  id: string;
  /** From the page's own gate (requireMainWamPage(mainWamPath.session(id))). */
  context: MainWamContext;
  behind?: boolean;
  /** Navigator WAM's Catatanku (NavigatorNoteSlot): drawn right after the module's action, nothing for anyone else. */
  note?: ReactNode;
}) {
  const now = new Date();
  const [data, gathers] = await Promise.all([loadSession(context, id, now), /^[0-9a-f-]{36}$/i.test(id) ? myGathers(context.viewer, id, now) : []]);
  if (!data) notFound();
  const tab = tabOfSession(data.session, context);
  const closeHref = tab?.startsWith("h") ? mainWamPath.agendaPrep(Number(tab.slice(1))) : mainWamPath.agenda(tab ? Number(tab) : undefined);
  // Module Peta sekitar hotel: a link in the place row when the place is at the hotel (or "Buka di Maps" for a station); nothing when it is nowhere on the map.
  const found = moduleOn(context.settings.modules, "peta") && data.view.place ? sessionMapLink(data.view.place, (await loadPeta()).places) : null;
  const mapLink = found ? (found.kind === "peta" ? { href: mainWamPath.map({ place: found.placeId }), external: false } : { href: found.url, external: true }) : null;
  const venues = data.view.place ? venuesOfPlace(data.view.place, await loadVenues()) : [];
  const agenda = behind ? await loadAgenda(context, tab, now) : null;
  const game = gameOfSession(data.view);
  const gameLocked = !!game && (await lockOf(context.settings, game.key, context.viewer)).guide;
  const played = isOlympicsSession(data.view.title) ? "olympics" : game?.key;
  const recap = isRecapGame(played) && !isNavigator(context.viewer) && (await recapsOnPhones(context)).has(played) ? played : null;
  // Kiriman spesial: the Award Night session links to the invitation once it reached this person.
  const awardNight = isAwardNight(data.view.title);
  const invitation = awardNight ? (await mySpecial("undangan", context.viewer.id).catch(() => null))?.received === true : false;
  // Meja Award Night: the guest's table and the plan; nothing for Navigator WAM or before the plan exists.
  const seatPlan = awardNight ? await myAwardPlan(context.viewer) : null;
  const pasar = isPasarSession(data.view.title), lab = isLabSession(data.view.title);
  const told = pasar || lab ? await pasarAccess(context) : null;
  return <>
    {agenda && <AgendaScreen {...agenda} since={hhmm(now.toISOString(), await readLang())} />}
    <SessionSheet view={data.view} contact={data.contact} denahHref={denahHrefOf(data.denah)} mapLink={mapLink} venues={venues} closeHref={closeHref} invitationHref={invitation ? mainWamPath.awardNight : null} pasarHref={told && pasar ? mainWamPath.pasar : null} labHref={told && lab ? mainWamPath.aiLab : null}
      gameLocked={gameLocked} recapHref={recap && mainWamPath.gameRecap(recap)}
      checklist={data.checklist ? { sessionId: data.session.id, items: data.checklist.items, sample: data.checklist.sample } : null}
      slots={{
        absen: <MyGatherNote mine={gatherFor(gathers, data.session.id)} />,
        action: <><SessionModuleAction session={data.session} context={context} now={now} />{note}</>,
        photos: <SessionPhotos session={data.session} context={context} />,
        seat: seatPlan ? <AwardSeatBox plan={seatPlan} /> : null,
      }} />
  </>;
}
