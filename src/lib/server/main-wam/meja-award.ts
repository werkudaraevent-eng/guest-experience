import "server-only";
import {
  AWARD_TABLE_MAX, awardPlanFor, dealAwardSeats,
  type AwardAdminData, type AwardAdminPerson, type AwardInput, type AwardPlanView, type AwardSeat, type AwardTable, type AwardZone,
} from "@/lib/main-wam/award-seating";
import { isNavigatorPosition } from "@/lib/main-wam/navigator";
import type { MainWamViewer } from "@/lib/main-wam/types";
import { isSupabaseConfigured, ServiceError } from "../config";
import { databaseError } from "../http";
import { adminFail, adminWaiting, db } from "./admin/common";
import { mwMissing, type DbError } from "./errors";
import { mainWamEventPeople, mainWamPeople } from "./people";
import { listGroupsReal } from "./read";

/*
 * Meja Award Night on the server (src/lib/main-wam/award-seating.ts, migration 202612240002): the guest's own table and
 * the floor plan for Detail sesi, and Admin WAM 2026's page (tables, who sits where, moves, Bagikan otomatis). Before
 * the migration the phone shows nothing and the admin page says it waits.
 */

type TableRow = { number: number; label: string | null; zone: string | null; sort: number | null };
type SeatRow = { employee_id: string; table_number: number; seat: number };

const tableOf = (row: TableRow): AwardTable => ({ number: row.number, label: row.label ?? "", zone: row.zone === "depan" ? "depan" : "umum", sort: row.sort ?? 0 });
const seatOf = (row: SeatRow): AwardSeat => ({ employeeId: row.employee_id, tableNumber: row.table_number, seat: row.seat });

/** Both tables; `migrated: false` before the migration, any other failure throws. */
async function readPlan(): Promise<{ migrated: boolean; tables: AwardTable[]; seats: AwardSeat[] }> {
  if (!isSupabaseConfigured()) return { migrated: false, tables: [], seats: [] };
  const [tables, seats] = await Promise.all([
    db().from("mw_award_tables").select("number,label,zone,sort").order("sort").order("number").limit(AWARD_TABLE_MAX + 10),
    db().from("mw_award_seats").select("employee_id,table_number,seat").limit(2000),
  ]);
  const error = (tables.error ?? seats.error) as DbError | null;
  if (error) { if (mwMissing(error)) return { migrated: false, tables: [], seats: [] }; databaseError({ message: error.message ?? "", code: error.code }); }
  return { migrated: true, tables: ((tables.data ?? []) as TableRow[]).map(tableOf), seats: ((seats.data ?? []) as SeatRow[]).map(seatOf) };
}

/**
 * Detail sesi of Award Night: the viewer's table and seat with the floor plan, the first names at their table.
 * Nothing for Navigator WAM (not guests), before the migration, without tables, or when the database fails.
 */
export async function myAwardPlan(viewer: Pick<MainWamViewer, "id" | "position">): Promise<AwardPlanView | null> {
  if (isNavigatorPosition(viewer.position)) return null;
  try {
    const plan = await readPlan();
    if (!plan.migrated || !plan.tables.length) return null;
    const own = plan.seats.find(seat => seat.employeeId === viewer.id);
    const names = own ? await mainWamPeople() : new Map<string, { name: string }>();
    return awardPlanFor(plan.tables, plan.seats, viewer.id, names);
  } catch {
    return null;
  }
}

/* ── Admin WAM 2026 ───────────────────────────────────────────────────────────────────────────── */

/** Award Night's guests: every active WAM account (BOD included) without Navigator WAM, sorted by id. */
async function awardGuests(): Promise<{ ids: string[]; bod: ReadonlySet<string> }> {
  const people = await mainWamEventPeople();
  const ids = [...people.accounts];
  const navigators = new Set<string>();
  for (let at = 0; at < ids.length; at += 500) {
    const { data, error } = await db().from("employees").select("id,position").in("id", ids.slice(at, at + 500));
    if (error) databaseError(error);
    for (const row of (data ?? []) as { id: string; position: string | null }[]) if (isNavigatorPosition(row.position)) navigators.add(row.id);
  }
  return { ids: ids.filter(id => !navigators.has(id)), bod: people.bod };
}

/** Admin: every table with its people by seat, the guests without a table, and how many guests there are. */
export async function loadAwardAdmin(): Promise<AwardAdminData> {
  const plan = await readPlan();
  if (!plan.migrated) return { migrated: false, tables: [], unseated: [], guests: 0 };
  const [guests, people, groups] = await Promise.all([awardGuests(), mainWamPeople(), listGroupsReal().then(read => read.data).catch(() => [])]);
  const groupOf = new Map<string, string>();
  for (const group of groups) for (const member of group.members) groupOf.set(member.employeeId, group.name);
  const personOf = (id: string): AwardAdminPerson => {
    const found = people.get(id);
    return { employeeId: id, name: found?.fullName || found?.name || "", department: found?.department ?? "", group: groupOf.get(id) ?? "", bod: guests.bod.has(id) };
  };
  const seated = new Set(plan.seats.map(seat => seat.employeeId));
  return {
    migrated: true,
    tables: plan.tables.map(table => ({
      ...table,
      seats: plan.seats.filter(seat => seat.tableNumber === table.number).sort((a, b) => a.seat - b.seat).map(seat => ({ ...personOf(seat.employeeId), seat: seat.seat })),
    })),
    unseated: guests.ids.filter(id => !seated.has(id)).map(personOf).sort((a, b) => a.name.localeCompare(b.name, "id")),
    guests: guests.ids.length,
  };
}

const refusals = { duplicate: "Kursi itu sudah terisi. Muat ulang halaman.", invalid: "Isian meja belum sesuai aturan. Periksa lagi lalu simpan.", inUse: "Orangnya tidak ada di Data karyawan." };

async function planOrWait() {
  const plan = await readPlan();
  if (!plan.migrated) throw adminWaiting();
  return plan;
}

/** Bagikan otomatis: deals every guest again (dealAwardSeats) and replaces the whole plan in one transaction. */
async function dealAgain(by: string | null): Promise<string> {
  const [guests, people, groups] = await Promise.all([awardGuests(), mainWamPeople(), listGroupsReal().then(read => read.data)]);
  if (!guests.ids.length) throw new ServiceError(422, "Belum ada tamu Award Night untuk dibagikan.");
  const ordered = [...groups].sort((a, b) => a.sort - b.sort || a.number - b.number);
  const groupOf = new Map<string, string>();
  for (const group of ordered) for (const member of group.members) groupOf.set(member.employeeId, group.id);
  const nameOf = new Map(ordered.map(group => [group.id, group.name]));
  const dealt = dealAwardSeats(guests.ids.map(id => ({ id, name: people.get(id)?.name ?? "", groupId: groupOf.get(id) ?? null, bod: guests.bod.has(id) })), { groupOrder: ordered.map(group => group.id) });
  const tables = dealt.map(table => ({ number: table.number, zone: table.zone, sort: table.number, label: table.zone === "depan" ? "BOD" : table.groupId ? nameOf.get(table.groupId) ?? "" : "" }));
  const seats = dealt.flatMap(table => table.members.map(member => ({ employeeId: member.id, table: table.number, seat: member.seat })));
  const { error } = await db().rpc("mw_award_replace", { p_tables: tables, p_seats: seats, p_by: by });
  if (error) { if (error.code === "42883" || error.code === "PGRST202") throw adminWaiting(); adminFail(error, { ...refusals, invalid: "Meja isi lebih dari 8 baru bisa disimpan setelah pembaruan database dijalankan. Denah lama tidak berubah." }); }
  return `${seats.length} tamu dibagikan ke ${tables.length} meja.`;
}

/** One admin action (awardInputSchema); answers with what to tell the admin. */
export async function saveAward(input: AwardInput, by: string | null): Promise<string> {
  if (input.action === "bagikan") { await planOrWait(); return dealAgain(by); }
  const plan = await planOrWait();
  const tableExists = (number: number) => plan.tables.some(table => table.number === number);
  switch (input.action) {
    case "tambah-meja": {
      const number = plan.tables.reduce((top, table) => Math.max(top, table.number), 0) + 1;
      if (number > AWARD_TABLE_MAX) throw new ServiceError(422, `Paling banyak ${AWARD_TABLE_MAX} meja.`);
      const { error } = await db().from("mw_award_tables").insert({ number, label: input.label, zone: input.zone, sort: number });
      if (error) adminFail(error, { ...refusals, duplicate: "Nomor meja itu sudah ada. Muat ulang halaman." });
      return `Meja ${number} ditambahkan.`;
    }
    case "ubah-meja": {
      if (!tableExists(input.number)) throw new ServiceError(404, "Meja tidak ditemukan. Muat ulang halaman.");
      const { error } = await db().from("mw_award_tables").update({ label: input.label, zone: input.zone as AwardZone }).eq("number", input.number);
      if (error) adminFail(error, refusals);
      return `Meja ${input.number} tersimpan.`;
    }
    case "hapus-meja": {
      if (!tableExists(input.number)) throw new ServiceError(404, "Meja tidak ditemukan. Muat ulang halaman.");
      const { error } = await db().from("mw_award_tables").delete().eq("number", input.number);
      if (error) adminFail(error, refusals);
      return `Meja ${input.number} dihapus. Tamunya kini belum punya meja.`;
    }
    case "lepas": {
      const { error } = await db().from("mw_award_seats").delete().eq("employee_id", input.employeeId);
      if (error) adminFail(error, refusals);
      return "Tamu dilepas dari mejanya.";
    }
    case "pindah": {
      if (!tableExists(input.table)) throw new ServiceError(404, "Meja tidak ditemukan. Muat ulang halaman.");
      const mine = plan.seats.find(seat => seat.employeeId === input.employeeId) ?? null;
      const holder = plan.seats.find(seat => seat.tableNumber === input.table && seat.seat === input.seat) ?? null;
      if (holder?.employeeId === input.employeeId) return "Tamu sudah di kursi itu.";
      if (holder && !mine) throw new ServiceError(409, "Kursi itu sudah terisi. Pilih kursi kosong, atau pindahkan tamu di kursi itu dulu.");
      const stamp = { updated_at: new Date().toISOString(), updated_by: by };
      if (holder) {
        // A swap: the holder gives the seat up first (one guest per seat), then both take their new seats.
        const off = await db().from("mw_award_seats").delete().eq("employee_id", holder.employeeId);
        if (off.error) adminFail(off.error, refusals);
      }
      const moved = await db().from("mw_award_seats").upsert({ employee_id: input.employeeId, table_number: input.table, seat: input.seat, ...stamp }, { onConflict: "employee_id" });
      if (moved.error) adminFail(moved.error, refusals);
      if (holder && mine) {
        const back = await db().from("mw_award_seats").insert({ employee_id: holder.employeeId, table_number: mine.tableNumber, seat: mine.seat, ...stamp });
        if (back.error) adminFail(back.error, refusals);
        return `Kursi ditukar: Meja ${input.table} kursi ${input.seat} dan Meja ${mine.tableNumber} kursi ${mine.seat}.`;
      }
      return `Tamu dipindah ke Meja ${input.table} kursi ${input.seat}.`;
    }
  }
}
