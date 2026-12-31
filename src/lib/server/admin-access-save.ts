import "server-only";
import { tidyGrant, type AdminGrant, type AdminGrantInput } from "@/lib/admin-access";
import { deleteGrant, hasGrant, requireActiveAccount, saveGrant } from "./admin-actor";
import { setBookingAdmin } from "./booking/admin";
import { rolesOf } from "./pra-wam/session";

/*
 * Super admin → Akses admin, with Booking Ruangan in it (31 Dec 2026). Booking has no page in
 * Journey Admin: its access is the Admin Booking role that Kelola → Akses also gives, so both places
 * always show the same people. Someone given only Booking gets no admin grant, and so cannot sign
 * in to Journey Admin.
 */

export type AccessSaved = { grant: AdminGrant | null; booking: boolean };

/** `booking` is absent when the super admin did not change it. */
export async function saveAccess(employeeId: string, input: AdminGrantInput, booking?: boolean): Promise<AccessSaved> {
  await requireActiveAccount(employeeId);
  const held = (await rolesOf(employeeId)).includes("ga");
  const { apps, allEvents, eventIds } = tidyGrant(input);
  const empty = !apps.length && !allEvents && !eventIds.length;
  const bookingOnly = empty && (held || booking === true) && !(await hasGrant(employeeId));
  const grant = bookingOnly ? null : await saveGrant(employeeId, input);
  if (booking !== undefined && booking !== held) await setBookingAdmin(employeeId, booking, null);
  return { grant, booking: booking ?? held };
}

/** Takes away everything Akses admin gives, Booking Ruangan too; the WAM account stays. */
export async function removeAccess(employeeId: string): Promise<void> {
  await deleteGrant(employeeId);
  if ((await rolesOf(employeeId)).includes("ga")) await setBookingAdmin(employeeId, false, null);
}
