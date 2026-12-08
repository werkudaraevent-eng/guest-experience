import { z } from "zod";
import { tvLimits } from "@/lib/pra-wam/tv";

/*
 * Foto ulang tahun (8 Dec 2026): the photo on an employee's birthday card on the TV. The admin picks it in Ubah karyawan, the
 * browser cuts the person out and makes it WebP, the server agrees a key and size, the browser puts it in storage, and the server
 * checks it before keeping its key on the employee. The key always names the employee it belongs to.
 */
export const BIRTHDAY_PHOTO_MIGRATION = "202612080008_employees_birthday_photo.sql";
export const birthdayPhotoPrefix = (employeeId: string) => `karyawan/ulang-tahun/${employeeId}/`;
export const birthdayPhotoKey = (employeeId: string, id: string) => `${birthdayPhotoPrefix(employeeId)}${id}.webp`;
/** Whether a key is a birthday photo of this employee (never another's, never another folder). */
export const isBirthdayPhotoKey = (employeeId: string, key: string) =>
  key.startsWith(birthdayPhotoPrefix(employeeId)) && /^[0-9a-f-]{36}[.]webp$/.test(key.slice(birthdayPhotoPrefix(employeeId).length));

const size = z.number().int().min(1, "Berkas kosong.").max(tvLimits.imageBytes, "Foto terlalu besar. Perkecil dulu, lalu unggah lagi.");
/** POST: step one (where to put it) or step two (it is there; keep it). */
export const birthdayPhotoBody = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), size }),
  z.object({ action: z.literal("confirm"), key: z.string().max(200), size, cut: z.boolean() }),
]);
