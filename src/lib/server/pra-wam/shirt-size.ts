import "server-only";
import type { Cell, SheetOut } from "../xlsx-write";
import { writeXlsx } from "../xlsx-write";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { createPrivilegedClient } from "../supabase/admin";
import { CLOSED_SHIRT_WINDOW, SHIRT_WINDOW_KEY, asShirtWindow, buildShirtOverview, shirtOpen, shirtState, type ShirtOverview, type ShirtPerson, type ShirtState, type ShirtWindow } from "@/lib/pra-wam/shirt-size";
import { listPeople } from "./appraisal";
import { notMigrated, type Member } from "./session";

/** The table that keeps the choice (migration 202612170001, 17 Des 2026). */
export const SHIRT_MIGRATION = "202612170001_wam_shirt_size.sql";

/** The person's own choice; `migrated` is false before the migration, when Beranda leaves the card out. */
export async function myShirtSize(employeeId: string): Promise<{ migrated: boolean; size: string | null }> {
  const { data, error } = await createPrivilegedClient().from("pw_shirt_sizes").select("size").eq("employee_id", employeeId).maybeSingle();
  if (error) { if (notMigrated(error)) return { migrated: false, size: null }; databaseError(error); }
  return { migrated: true, size: (data?.size as string | undefined) ?? null };
}

/** The window as stored; closed when nothing is saved or pw_settings cannot be read. */
export async function readShirtWindow(): Promise<ShirtWindow> {
  const { data, error } = await createPrivilegedClient().from("pw_settings").select("value").eq("key", SHIRT_WINDOW_KEY).maybeSingle();
  if (error) { if (notMigrated(error)) return CLOSED_SHIRT_WINDOW; databaseError(error); }
  return asShirtWindow(data?.value);
}

/** Any admin: the switch and the two optional moments. */
export async function saveShirtWindow(window: ShirtWindow): Promise<ShirtWindow> {
  const { error } = await createPrivilegedClient().from("pw_settings").upsert({ key: SHIRT_WINDOW_KEY, value: window, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) { if (notMigrated(error)) throw new ServiceError(503, "Pengaturan menunggu tabel pw_settings (migrasi 202611120001)."); databaseError(error); }
  return window;
}

/** What the participant sees: their size, whether the migration is there, and the window's state now. */
export type MyShirt = { migrated: boolean; size: string | null; state: ShirtState };
export async function myShirt(employeeId: string, now = new Date()): Promise<MyShirt> {
  const [mine, window] = await Promise.all([myShirtSize(employeeId), readShirtWindow()]);
  return { ...mine, state: shirtState(window, now) };
}

/** Saves the person's size while the window is open; choosing again replaces it. */
export async function saveShirtSize(member: Pick<Member, "id">, size: string, now = new Date()): Promise<void> {
  if (!shirtOpen(await readShirtWindow(), now)) throw new ServiceError(403, "Pemilihan ukuran kaos sedang tidak dibuka.");
  const { error } = await createPrivilegedClient().from("pw_shirt_sizes").upsert({ employee_id: member.id, size, updated_at: new Date().toISOString() }, { onConflict: "employee_id" });
  if (error) {
    if (notMigrated(error)) throw new ServiceError(503, "Ukuran kaos belum bisa disimpan. Panitia sedang menyiapkannya.");
    databaseError(error);
  }
}

/** Admin WAM → Ukuran kaos: everyone with an active account, and what each chose. */
export async function shirtOverview(): Promise<ShirtOverview> {
  const client = createPrivilegedClient();
  const [people, chosen] = await Promise.all([listPeople(), client.from("pw_shirt_sizes").select("employee_id,size")]);
  if (chosen.error && !notMigrated(chosen.error)) databaseError(chosen.error);
  const migrated = !chosen.error;
  const sizeOf = new Map((chosen.data ?? []).map(row => [row.employee_id as string, row.size as string]));
  const list: ShirtPerson[] = people.map(person => ({ id: person.id, name: person.name, department: person.department ?? "", size: sizeOf.get(person.id) ?? null }));
  return buildShirtOverview(list, migrated);
}

/** The .xlsx for the order: the count per size on the first sheet, every person on the second. */
export async function shirtWorkbook(): Promise<Buffer> {
  const overview = await shirtOverview();
  const header: Cell[] = ["Ukuran", "Jumlah"];
  const recap: SheetOut = {
    name: "Rekap", widths: [14, 12],
    rows: [header, ...overview.tally.map((row): Cell[] => [row.size, row.count]), ["Belum memilih", overview.total - overview.chosen], ["Semua orang", overview.total]],
  };
  const people: SheetOut = {
    name: "Per orang", widths: [34, 28, 12],
    rows: [["Nama", "Departemen", "Ukuran"], ...overview.people.map((person): Cell[] => [person.name, person.department, person.size ?? ""])],
  };
  return writeXlsx([recap, people]);
}
