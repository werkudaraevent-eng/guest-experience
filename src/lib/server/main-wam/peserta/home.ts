import "server-only";
import { mainWamCan } from "@/lib/main-wam/access";
import {
  announcementCandidates, homeCardView, homeCountdown, homeSlides, nextChangeAt, nextWibMidnight, nowView, pickCard, prepTarget, recapCandidate, silentCandidates, surveyCandidate,
  travelCandidate, voteCandidate, votingCandidates, type HomeCandidate, type HomeData, type PrepTarget,
} from "@/lib/main-wam/peserta/home";
import { checklistProgress, visibleSessions } from "@/lib/main-wam/ceklis/ceklis";
import { daysUntilEvent } from "@/lib/main-wam/greeting";
import { QR_ABSEN_VISIBLE } from "@/lib/main-wam/modules";
import { isNavigator } from "@/lib/main-wam/navigator";
import type { RecapGame } from "@/lib/main-wam/rekap";
import { wibDate } from "@/lib/main-wam/rundown";
import { gatherFor } from "@/lib/main-wam/titik";
import type { MwSession } from "@/lib/main-wam/types";
import { myChecks, readChecklists } from "../ceklis/data";
import { mealsForHome } from "../makan";
import { pinnedForMe } from "../notes";
import { choicesForHome } from "../pilihan";
import { attendanceOf, awardCategories, listTrips, seatsOf, shownSessions, silentQuestions, votedCategories } from "../read";
import type { MainWamContext } from "../gate";
import { recapsOnPhones } from "../rekap";
import { readLang } from "../lang";
import { surveyFor } from "../survey";
import { myGathers } from "../titik";
import { openVoteFor } from "../vote";

/*
 * Beranda's data (P01/P02), for the page and GET mainWamApi.home: the Sekarang card and the one
 * contextual card, from fondasi's readers. Each part reads only what it can show: the module is
 * on and the role takes part (BOD do not check in, send Silent Meeting or vote), and the trips only
 * on the first and last day. A part that fails is left out; the page still shows the rest.
 */

export type { HomeData };

const none = <T>(value: T) => () => value;

/** The Sekarang card's agenda has a checklist this person has not finished: how far they are. A read that fails says nothing. */
async function unfinishedChecklist(sessionId: string, employeeId: string): Promise<{ done: number; total: number } | null> {
  try {
    const [lists, checked] = await Promise.all([readChecklists(), myChecks(employeeId)]);
    const items = lists.data.get(sessionId)?.items ?? [];
    const progress = checklistProgress(items, checked);
    return progress.total > 0 && !progress.complete ? { done: progress.done, total: progress.total } : null;
  } catch { return null; }
}

/** Before the first day: where Persiapan berangkat leads (a Persiapan agenda's checklist, else Perjalanan). A read that fails leads to Perjalanan. */
async function prepLink(context: MainWamContext, sessions: readonly MwSession[]): Promise<PrepTarget> {
  const { viewer, settings } = context;
  const off = prepTarget({ ceklisOn: false, sessions, checklists: new Map(), checked: new Set(), event: settings.event });
  if (!settings.modules.ceklis) return off;
  try {
    const [lists, checked] = await Promise.all([readChecklists(), myChecks(viewer.id)]);
    return prepTarget({ ceklisOn: true, sessions, checklists: lists.data, checked, event: settings.event });
  } catch { return off; }
}

export async function loadHome(context: MainWamContext, now: Date): Promise<HomeData> {
  const { viewer, settings } = context;
  const lang = await readLang();
  const modules = settings.modules;
  const absenOn = modules.absen && mainWamCan(viewer, "absen");
  const today = wibDate(now.toISOString());
  const travelDay = today === settings.event.startDate || today === settings.event.endDate;

  const reading = shownSessions().then(read => ({ ...read, failed: false })).catch(() => ({ data: [] as MwSession[], migrated: true, failed: true }));
  // Module Ceklis off: the Persiapan agendas (before the first day) do not exist for participants.
  const showing = reading.then(read => visibleSessions(read.data, settings.event, modules.ceklis));
  const [sessionsRead, sessions, survey, prep, attendance, pinned, questions, categories, voted, trips, seats, choices, meals, vote, recaps, gathers] = await Promise.all([
    reading,
    showing,
    // Survei reads the questionnaire only once its session has started (surveyFor, audit R7).
    showing.then(shown => surveyFor(context, shown, now)).catch(none(null)),
    // Only before the first day: where the countdown's Persiapan leads.
    daysUntilEvent(now, settings.event) !== null ? showing.then(shown => prepLink(context, shown)) : null,
    absenOn ? attendanceOf({ employeeId: viewer.id }).then(read => read.data).catch(none([])) : Promise.resolve([]),
    pinnedForMe(viewer.id, now).catch(none([])),
    modules.silent && mainWamCan(viewer, "silent-kirim") ? silentQuestions().then(read => read.data).catch(none([])) : Promise.resolve([]),
    modules.voting && mainWamCan(viewer, "voting") ? awardCategories().then(read => read.data).catch(none([])) : Promise.resolve([]),
    modules.voting && mainWamCan(viewer, "voting") ? votedCategories(viewer.id).then(read => read.data).catch(none(new Set<string>())) : Promise.resolve(new Set<string>()),
    travelDay ? listTrips().then(read => read.data).catch(none([])) : Promise.resolve([]),
    travelDay ? seatsOf(viewer.id).then(read => read.data).catch(none([])) : Promise.resolve([]),
    // Pilihan peserta: never fails Beranda ([] on any error or before the migration).
    choicesForHome(context, now).catch(none([])),
    mealsForHome(context, now),
    openVoteFor(context, now).catch(none(null)),
    // A Navigator has no game screens, so no recap either.
    isNavigator(viewer) ? new Map<RecapGame, string>() : recapsOnPhones(context, now.getTime()),
    myGathers(viewer, undefined, now),
  ]);
  const checkedIn = new Map(attendance.map(row => [row.sessionId, row.checkedInAt]));
  const view = nowView({ sessions, now, event: settings.event, absenOn, checkedIn, qr: QR_ABSEN_VISIBLE, lang });
  const session = view.kind === "sesi" ? sessions.find(item => item.id === view.sessionId) ?? null : null;
  const ceklis = session && modules.ceklis ? await unfinishedChecklist(session.id, viewer.id) : null;
  // H-minus (FigCraft 7672): before the first day the hero counts down instead of the slide.
  const countdown = prep ? homeCountdown(now, settings.event, prep, lang) : null;

  const candidates: HomeCandidate[] = [
    ...announcementCandidates(pinned, now),
    ...silentCandidates(questions, sessions, now),
    ...votingCandidates(categories, voted, now),
    ...[voteCandidate(vote), travelCandidate(trips, seats, now, lang), recapCandidate(recaps, now), surveyCandidate(survey, lang)].filter((card): card is HomeCandidate => !!card),
  ];
  const picked = pickCard(candidates, modules, now);
  const refreshAt = nextChangeAt(sessions, now, [...pinned.map(note => note.pinnedUntil), ...candidates.map(card => card.until), ...choices.map(choice => choice.closesAt), meals?.closesAt, countdown ? nextWibMidnight(now) : null]);
  return { migrated: sessionsRead.migrated && settings.migrated, now: view, slides: homeSlides(sessions, now, view, lang), session, card: picked ? homeCardView(picked, now, lang) : null, refreshAt, serverNow: now.toISOString(), failed: sessionsRead.failed, gather: gatherFor(gathers, view.kind === "sesi" && !countdown ? view.sessionId : undefined), ceklis, choices, meals, countdown };
}
