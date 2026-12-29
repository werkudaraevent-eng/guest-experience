import "server-only";
import { carbonTripRows, type CarbonAdminData, type CarbonAdminParticipation } from "@/lib/main-wam/admin/karbon";
import { moduleOn } from "@/lib/main-wam/modules";
import { isNavigatorPosition } from "@/lib/main-wam/navigator";
import type { MainWamSettings } from "@/lib/main-wam/types";
import { createPrivilegedClient } from "../../supabase/admin";
import { gatherCarbon, seatsPerTrip } from "../panitia/carbon";
import { carbonAnswerRowKey } from "../peserta/carbon-answer";
import { mainWamEventPeople } from "../people";
import { mainWamSettingsState } from "../settings";

/*
 * Admin WAM 2026 → Jejak karbon on the server (see src/lib/main-wam/admin/karbon.ts). Read-only. Each part is
 * read on its own and never throws to the page: a part that cannot be read is left empty and `partial` says so.
 * Participation is counted from the row keys of pw_settings ("mwc_" keys, peserta/carbon-answer.ts) and the one
 * field filledBy (Navigator WAM); no answer and no name ever leaves this file.
 */

const missingStore = (error: { code?: string; message?: string }) => ["42P01", "PGRST205"].includes(error.code ?? "") || /pw_settings/.test(error.message ?? "");
const EMPTY_BILLS = { listrikKwh: null, airM3: null, lpgKg: null, sampahKg: null };

/** Every saved answer's key, and whether a Navigator WAM filled it in. Throws on a failure other than a missing table. */
async function answerRows(): Promise<{ rows: Map<string, boolean>; storage: "ok" | "waiting" }> {
  const rows = new Map<string, boolean>();
  const client = createPrivilegedClient();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from("pw_settings").select("key,filled_by:value->>filledBy").like("key", "mwc_%").order("key").range(from, from + 999);
    if (error) {
      if (missingStore(error)) return { rows, storage: "waiting" };
      throw new Error(error.message);
    }
    const page = (data ?? []) as { key: string; filled_by: string | null }[];
    for (const row of page) if (/^mwc_[0-9a-f]{32}$/.test(row.key)) rows.set(row.key, !!row.filled_by);
    if (page.length < 1000) break;
  }
  return { rows, storage: "ok" };
}

/** The ids of Navigator WAM (by position, as the Navigator pages decide). */
async function navigatorIds(): Promise<Set<string>> {
  const { data, error } = await createPrivilegedClient().from("employees").select("id,position").limit(5000);
  if (error) throw new Error(error.message);
  return new Set(((data ?? []) as { id: string; position: string | null }[]).filter(row => isNavigatorPosition(row.position)).map(row => row.id));
}

/** Of the event's participants (WAM accounts minus Navigators): how many saved an answer, and how many a Navigator filled. */
export async function carbonParticipation(): Promise<CarbonAdminParticipation> {
  const [{ accounts }, navigators, { rows, storage }] = await Promise.all([mainWamEventPeople(), navigatorIds(), answerRows()]);
  const participants = accounts.filter(id => !navigators.has(id));
  let filled = 0;
  let byNavigator = 0;
  for (const id of participants) {
    const navigator = rows.get(carbonAnswerRowKey(id));
    if (navigator === undefined) continue;
    filled += 1;
    if (navigator) byNavigator += 1;
  }
  return { total: participants.length, filled, byNavigator, storage };
}

/** Everything the page shows. Never throws. */
export async function loadCarbonAdmin(): Promise<CarbonAdminData> {
  const empty: CarbonAdminData = { moduleOn: false, demo: false, total: null, extras: [], basis: null, bills: EMPTY_BILLS, trips: [], otherSteps: 0, participation: null, partial: true };
  let settings: MainWamSettings;
  try { settings = await mainWamSettingsState(); } catch { return empty; }
  const { listrikKwh, airM3, lpgKg, sampahKg } = settings.carbon ?? EMPTY_BILLS;
  const data: CarbonAdminData = { ...empty, moduleOn: moduleOn(settings.modules, "karbon"), demo: settings.sampleRundown === true, bills: { listrikKwh, airM3, lpgKg, sampahKg }, partial: false };

  const [counted, participation] = await Promise.allSettled([gatherCarbon(settings), carbonParticipation()]);
  if (counted.status === "fulfilled") {
    const { people, trips, seats, extras, result } = counted.value;
    data.extras = extras.map(({ id, input }) => ({ id, input }));
    data.trips = carbonTripRows(trips, seatsPerTrip(seats), people);
    data.otherSteps = trips.length - data.trips.length;
    data.basis = result.basis;
    data.total = result.empty ? null : { kg: result.kg, tonnes: result.tonnes, parts: result.parts, hotelFrom: result.hotelFrom };
  } else data.partial = true;
  if (participation.status === "fulfilled") data.participation = participation.value;
  else data.partial = true;
  return data;
}
