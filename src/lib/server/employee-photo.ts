import "server-only";
import { randomUUID } from "node:crypto";
import { BIRTHDAY_PHOTO_MIGRATION, birthdayPhotoKey, isBirthdayPhotoKey } from "@/lib/employee-photo";
import { ServiceError } from "./config";
import { databaseError } from "./http";
import { isR2Configured, presignUpload, readObject, removeObjects, verifyUpload } from "./r2";
import { createPrivilegedClient } from "./supabase/admin";

const notReady = () => new ServiceError(503, "Penyimpanan foto belum disiapkan. Hubungi admin sistem.");
const noColumn = (error: { code?: string; message?: string }) => ["42703", "PGRST204"].includes(error.code ?? "") && /birthday_photo/.test(error.message ?? "");
const waiting = () => new ServiceError(503, `Foto ulang tahun menunggu migrasi ${BIRTHDAY_PHOTO_MIGRATION}.`);

async function current(employeeId: string): Promise<{ key: string | null }> {
  const { data, error } = await createPrivilegedClient().from("employees").select("id,birthday_photo_key").eq("id", employeeId).maybeSingle();
  if (error) { if (noColumn(error)) throw waiting(); databaseError(error); }
  if (!data) throw new ServiceError(404, "Karyawan tidak ditemukan.");
  return { key: (data.birthday_photo_key as string | null) ?? null };
}

/** Step one: where to put the photo (WebP, the agreed size). */
export async function startBirthdayPhoto(employeeId: string, size: number): Promise<{ key: string; uploadUrl: string }> {
  if (!isR2Configured()) throw notReady();
  await current(employeeId);
  const key = birthdayPhotoKey(employeeId, randomUUID());
  return { key, uploadUrl: await presignUpload(key, "image/webp", size) };
}

/** Step two: the photo is there with the agreed size and is a picture; it replaces the one before, which is removed. */
export async function confirmBirthdayPhoto(employeeId: string, input: { key: string; size: number; cut: boolean }): Promise<void> {
  if (!isR2Configured()) throw notReady();
  if (!isBirthdayPhotoKey(employeeId, input.key)) throw new ServiceError(403, "Unggahan tidak dikenali. Ulangi dari awal.");
  const discard = () => removeObjects([input.key]).catch(() => undefined);
  try { await verifyUpload(input.key, input.size, ["webp"]); } catch (error) { await discard(); throw error; }
  try {
    const before = await current(employeeId);
    const { error } = await createPrivilegedClient().from("employees")
      .update({ birthday_photo_key: input.key, birthday_photo_cut: input.cut, birthday_photo_at: new Date().toISOString() }).eq("id", employeeId);
    if (error) { if (noColumn(error)) throw waiting(); databaseError(error); }
    if (before.key && before.key !== input.key) await removeObjects([before.key]).catch(() => undefined);
  } catch (error) { await discard(); throw error; }
}

/** Takes the photo off the employee (the card then has none) and removes it from storage. */
export async function removeBirthdayPhoto(employeeId: string): Promise<void> {
  const before = await current(employeeId);
  const { error } = await createPrivilegedClient().from("employees").update({ birthday_photo_key: null, birthday_photo_cut: false, birthday_photo_at: null }).eq("id", employeeId);
  if (error) { if (noColumn(error)) throw waiting(); databaseError(error); }
  if (before.key && isR2Configured()) await removeObjects([before.key]).catch(() => undefined);
}

/** The photo's bytes for the admin's preview, or null. */
export async function readBirthdayPhoto(employeeId: string): Promise<{ bytes: Uint8Array; type: string } | null> {
  if (!isR2Configured()) return null;
  const { key } = await current(employeeId);
  return key ? readObject(key) : null;
}
