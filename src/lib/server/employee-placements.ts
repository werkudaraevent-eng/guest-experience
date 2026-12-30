import "server-only";
import type { EmployeePlacement } from "@/lib/employees";
import { eventEndsAt } from "@/lib/main-wam/peserta/survey";
import { mainWamAdminPath, wamAdminPath } from "@/lib/routes";
import { databaseError } from "./http";
import { mwMissing } from "./main-wam/errors";
import { readMainWamSettings } from "./main-wam/settings";
import { currentForm } from "./pra-wam/questionnaire";
import { stayMissing } from "./pra-wam/stay";
import { createPrivilegedClient } from "./supabase/admin";

type DbError = { code?: string; message?: string };
/** The row, or null when there is none or its table waits for its migration; any other failure throws. */
function rowOf<T>({ data, error }: { data: unknown; error: DbError | null }): T | null {
  if (!error) return (data as T | null) ?? null;
  if (mwMissing(error) || stayMissing(error)) return null;
  return databaseError({ message: error.message ?? "", code: error.code });
}

/**
 * Where one person is still placed in WAM 2026: room, Award Night table, train or bus seats, group
 * (28 Des 2026). Making someone inactive changes Data karyawan only, so these keep their name;
 * Ubah karyawan warns with this list and links to where each is let go. Reads only. Empty once the
 * event is over: those placements are history then.
 */
export async function employeePlacements(employeeId: string, now = new Date()): Promise<EmployeePlacement[]> {
  const over = eventEndsAt((await readMainWamSettings()).event.endDate);
  if (over && now.getTime() >= Date.parse(over)) return [];
  const client = createPrivilegedClient();
  const form = await currentForm();
  const [bed, table, seats, member] = await Promise.all([
    form ? client.from("cq_stay_members").select("room_id").eq("form_id", form.id).eq("employee_id", employeeId).maybeSingle() : { data: null, error: null },
    client.from("mw_award_seats").select("table_number,seat").eq("employee_id", employeeId).maybeSingle(),
    client.from("mw_trip_seats").select("trip_id,seat").eq("employee_id", employeeId).limit(50),
    client.from("mw_group_members").select("group_id").eq("employee_id", employeeId).limit(1).maybeSingle(),
  ]);
  const inRoom = rowOf<{ room_id: string }>(bed);
  const atTable = rowOf<{ table_number: number; seat: number }>(table);
  const onTrips = rowOf<{ trip_id: string; seat: string | null }[]>(seats) ?? [];
  const inGroup = rowOf<{ group_id: string }>(member);
  const [room, trips, group] = await Promise.all([
    inRoom ? client.from("cq_stay_rooms").select("name").eq("id", inRoom.room_id).maybeSingle() : { data: null, error: null },
    onTrips.length ? client.from("mw_trips").select("id,title").in("id", onTrips.map(row => row.trip_id)).order("sort") : { data: [], error: null },
    inGroup ? client.from("mw_groups").select("name").eq("id", inGroup.group_id).maybeSingle() : { data: null, error: null },
  ]);
  const roomName = rowOf<{ name: string }>(room)?.name;
  const groupName = rowOf<{ name: string }>(group)?.name;
  return [
    ...(inRoom ? [{ label: roomName ?? "Kamar", href: wamAdminPath.questionnaire.rooms }] : []),
    ...(atTable ? [{ label: `Meja ${atTable.table_number} Awarding Night, kursi ${atTable.seat}`, href: mainWamAdminPath.awardTables }] : []),
    ...(rowOf<{ id: string; title: string }[]>(trips) ?? []).map(trip => {
      const seat = onTrips.find(row => row.trip_id === trip.id)?.seat?.trim();
      return { label: seat ? `${trip.title}, ${seat}` : trip.title, href: mainWamAdminPath.travel };
    }),
    ...(inGroup ? [{ label: groupName ? `Kelompok ${groupName}` : "Kelompok", href: mainWamAdminPath.groups }] : []),
  ];
}
