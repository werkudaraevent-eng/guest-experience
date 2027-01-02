import { z } from "zod";
import { photoFileName } from "@/lib/main-wam/unduh/names";
import { ALBUM_KEY_PATTERN, ALL_ALBUMS, AUTO_ALBUM, PHOTO_SOURCES } from "./album";
import { MAX_BESAR_BYTES, MAX_BESAR_SIDE, MAX_KECIL_BYTES, MAX_SEDANG_BYTES } from "./limits";
import type { PhotographerStatus } from "./types";

/*
 * What the photographer APIs accept (portal and admin). Messages are plain Indonesian: the portal's person reads them as they are.
 * Pure; shared by the APIs and the tests.
 */

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:?\d{2})$/;
const isTime = (value: string) => Number.isFinite(Date.parse(value));

/** The phone's or camera's id of a file (a hex hash of its name, size and time): the same file always has the same id, so a repeat is kept once. */
export const CLIENT_ID = /^[0-9a-f]{16,64}$/;
const size = (max: number) => z.number("Ukuran berkas tidak dikenali.").int("Ukuran berkas tidak dikenali.").min(1, "Berkas kosong.").max(max, "Foto terlalu besar. Kecilkan fotonya lalu coba lagi.");

/** POST unggah: what the browser made of one photo, before it sends the three files. */
export const uploadStartSchema = z.object({
  clientId: z.string().regex(CLIENT_ID, "Foto tidak dikenali. Pilih fotonya lagi."),
  albumKey: z.string().refine(key => key === AUTO_ALBUM || ALBUM_KEY_PATTERN.test(key), "Album tidak dikenali. Pilih albumnya lagi."),
  takenAt: z.string().regex(ISO, "Waktu foto tidak dikenali.").refine(isTime, "Waktu foto tidak dikenali."),
  width: z.number().int().min(1).max(MAX_BESAR_SIDE),
  height: z.number().int().min(1).max(MAX_BESAR_SIDE),
  size: size(MAX_BESAR_BYTES),
  midSize: size(MAX_SEDANG_BYTES),
  thumbSize: size(MAX_KECIL_BYTES),
});
export type UploadStart = z.input<typeof uploadStartSchema>;

/** POST simpan: the same, plus the token the first step answered with. */
export const uploadConfirmSchema = uploadStartSchema.extend({
  token: z.string().regex(/^\d{10,13}\.[0-9a-f]{64}$/, "Unggahan tidak dikenali. Ulangi dari awal."),
});
export type UploadConfirm = z.input<typeof uploadConfirmSchema>;

/** Admin: a new photographer, or the changes to one. */
export const photographerSchema = z.object({
  name: z.string().trim().min(1, "Tulis nama fotografer.").max(80, "Nama paling panjang 80 huruf."),
  studio: z.string().trim().max(80, "Studio paling panjang 80 huruf.").nullable().optional().transform(value => value || null),
  /** When the link stops working (optional); the end of a day is the usual pick. */
  expiresAt: z.string().regex(ISO, "Waktu berakhir tidak dikenali.").refine(isTime, "Waktu berakhir tidak dikenali.").nullable().optional().transform(value => value ?? null),
});
export type PhotographerInput = z.output<typeof photographerSchema>;

/** Admin: a new link; `expiresAt` only when it is to change (null = no expiry), left out = the expiry stays. */
export const newLinkSchema = z.object({
  expiresAt: z.string().regex(ISO, "Waktu berakhir tidak dikenali.").refine(isTime, "Waktu berakhir tidak dikenali.").nullable().optional(),
});

/** Admin: hide or show a photo or an album. */
export const hiddenSchema = z.object({ hidden: z.boolean("Pilih tampil atau sembunyi.") });

/** The state of a link: dicabut (revoked) beats kedaluwarsa (expired) beats aktif. */
export function photographerStatus(row: { revokedAt: string | null; expiresAt: string | null }, now = new Date()): PhotographerStatus {
  if (row.revokedAt) return "dicabut";
  if (row.expiresAt && Date.parse(row.expiresAt) <= now.getTime()) return "kedaluwarsa";
  return "aktif";
}

/** A capture time the server keeps: the one given, unless it is not a time, lies in the future (a wrong clock), or is before 2015. */
export function keptCaptureTime(given: string, now = new Date()): string {
  const at = Date.parse(given);
  if (!Number.isFinite(at) || at > now.getTime() + 24 * 60 * 60_000 || at < Date.parse("2015-01-01T00:00:00Z")) return now.toISOString();
  return new Date(at).toISOString();
}

/** The cursor of a list of photos: "f~<taken_at>~<id>" (ISO with Z, as keptCaptureTime writes it). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** What the app's list may be asked for: every album, or one album's id. */
export const albumScope = z.union([z.enum([ALL_ALBUMS, ...PHOTO_SOURCES]), z.uuid()], "Album tidak dikenali.");

export type PhotoCursor = { at: string; id: string };
export const encodePhotoCursor = (row: { takenAt: string; id: string }) => `f~${new Date(row.takenAt).toISOString()}~${row.id}`;
/** The cursor of a request: null for none, false for one that is not ours (a 422). */
export function decodePhotoCursor(raw: string | null | undefined): PhotoCursor | null | false {
  if (!raw) return null;
  if (raw.length > 100) return false;
  const [tag, at, id] = raw.split("~");
  if (tag !== "f" || !at || !ISO.test(at) || !isTime(at) || !UUID.test(id ?? "")) return false;
  return { at: new Date(at).toISOString(), id: id.toLowerCase() };
}

/**
 * A photo's file name when it is saved by a plain download: `wam-2026_YYYYMMDD-HHMMSS.jpg`, the capture time in WIB, so a phone's file
 * list sorts by time (keputusan 46). A photo without a believable time falls back to a short id.
 */
export const downloadName = (takenAt: string, id: string): string => photoFileName(takenAt, { fallback: id });
