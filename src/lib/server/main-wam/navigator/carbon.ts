import "server-only";
import { isNavigator, isNavigatorPosition } from "@/lib/main-wam/navigator";
import type { NavigatorCarbonList } from "@/lib/main-wam/navigator-karbon";
import { carbonFormOpen } from "@/lib/main-wam/peserta/carbon-saya";
import { carbonAnswerInputSchema, type CarbonTravel } from "@/lib/pra-wam/carbon";
import { ServiceError } from "../../config";
import { databaseError } from "../../http";
import { createPrivilegedClient } from "../../supabase/admin";
import type { MainWamContext } from "../gate";
import { limitPerPerson } from "../panitia/common";
import { mainWamEventPeople, mainWamPeople } from "../people";
import { awardCarbon } from "../poin";
import { carbonAnswerKeys, carbonAnswerRowKey, insertCarbonAnswerIfNone } from "../peserta/carbon-answer";

/*
 * Navigator WAM, Jejak karbon for participants (owner, 23 Dec 2026). The participants are the event's people
 * (every active WAM account, as the event's own carbon counts them: people.ts) minus the Navigators. Who has an
 * entry: their own Jejak karbon row (peserta/carbon-answer.ts, the very row their page reads). A Navigator sees
 * only who has none, and may add one; never over a row that is there (one insert that does nothing on conflict).
 * The karbon points of that entry go to the participant (awardCarbon, once per person); the Navigator gets none.
 */

/**
 * A Navigator WAM, or panitia/admin (owner, 24 Dec 2026: Kelola, Jejak karbon peserta uses the same list and the same
 * add-only save, instead of its old sample rows): 403 for everyone else.
 */
export function requireNavigator(context: MainWamContext): MainWamContext {
  const roles = context.viewer.roles ?? [];
  const committee = roles.includes("panitia") || roles.includes("admin");
  if (!isNavigator(context.viewer) && !committee) throw new ServiceError(403, "Halaman ini khusus Navigator WAM dan panitia.");
  return context;
}

/** The ids of the Navigators (by position, as isNavigator decides). */
async function navigatorIds(): Promise<Set<string>> {
  const { data, error } = await createPrivilegedClient().from("employees").select("id,position").limit(5000);
  if (error) databaseError(error);
  return new Set(((data ?? []) as { id: string; position: string | null }[]).filter(row => isNavigatorPosition(row.position)).map(row => row.id));
}

/** The participants a Navigator may fill for: the event's accounts minus the Navigators, with name and department. */
async function participants() {
  const [{ accounts }, people, navigators] = await Promise.all([mainWamEventPeople(), mainWamPeople(), navigatorIds()]);
  return accounts.filter(id => !navigators.has(id)).flatMap(id => {
    const person = people.get(id);
    return person ? [{ id, name: person.name, department: person.department, photo: person.photo ?? null }] : [];
  });
}

/** Who has not filled Jejak karbon yet (sorted by name), and how many of all participants have. */
export async function loadNavigatorCarbon(context: MainWamContext, now: Date): Promise<NavigatorCarbonList> {
  requireNavigator(context);
  const [list, { keys, storage }] = await Promise.all([participants(), carbonAnswerKeys()]);
  const people = list.filter(person => !keys.has(carbonAnswerRowKey(person.id))).sort((a, b) => a.name.localeCompare(b.name, "id"));
  return { people, filled: list.length - people.length, total: list.length, open: carbonFormOpen(context.settings.event.endDate, now), storage };
}

/**
 * Fills Jejak karbon for one participant who has none: the calculator's answer (Pra WAM's schema), filled_by the
 * Navigator. 409 when they already have an entry (nothing changes), 404 for someone who is not a participant.
 */
export async function saveForParticipant(context: MainWamContext, employeeId: string, input: unknown, now: Date): Promise<{ employeeId: string; answer: CarbonTravel }> {
  const { viewer } = requireNavigator(context);
  const parsed = carbonAnswerInputSchema.safeParse(input);
  if (!parsed.success) throw new ServiceError(400, parsed.error.issues[0]?.message ?? "Isian belum benar.");
  if (!carbonFormOpen(context.settings.event.endDate, now)) throw new ServiceError(409, "Pengisian sudah ditutup.");
  if (!(await participants()).some(person => person.id === employeeId)) throw new ServiceError(404, "Peserta tidak ditemukan.");
  await limitPerPerson("karbon-navigator", viewer.id, 120);
  const saved = await insertCarbonAnswerIfNone(employeeId, parsed.data, viewer.id, now);
  if (!saved) throw new ServiceError(409, "Peserta ini sudah mengisi Jejak karbon. Isiannya tidak diubah.");
  // The points are the participant's, once (poin.ts); never fails the save.
  await awardCarbon(employeeId, saved).catch(() => undefined);
  return { employeeId, answer: saved };
}
