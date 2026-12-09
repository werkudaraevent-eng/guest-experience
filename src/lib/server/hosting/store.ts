import "server-only";
import { ServiceError } from "../config";
import { databaseError } from "../http";

/*
 * Hosting's tables (migration 202612080009), read and written with the service role only. Before
 * the migration runs every read and write answers 503 with the migration's name, so the app can
 * say what waits instead of failing.
 */

export const HOSTING_MIGRATION = "202612080009_hosting.sql";
type DbError = { code?: string; message?: string };

/** The table or the function is not there yet, by the database's own code. Anything else is a fault, not a waiting migration. */
export const missing = (error: DbError): boolean => ["42P01", "PGRST205", "42883", "PGRST202"].includes(error.code ?? "");
/**
 * The guests' short-address column (202612090001_hosting_short_code.sql) is not there yet. Hosting works without it: the guests keep
 * their long links. Without this the whole list failed on a database that had only the first migration (10 Dec 2026).
 */
export const noCodeColumn = (error: DbError | null | undefined): boolean =>
  !!error && (error.code === "42703" || error.code === "PGRST204") && /\bcode\b/.test(error.message ?? "");
/** The column list without the short address. */
export const withoutCode = (columns: string) => columns.split(",").filter(column => column !== "code").join(",");
export const waitingForMigration = () => new ServiceError(503, `Hosting menunggu migrasi ${HOSTING_MIGRATION}.`);

const known: Record<string, [number, string]> = {
  HOSTING_NOT_EMPLOYEE: [422, "Karyawan tidak ditemukan atau sudah tidak aktif."],
  HOSTING_INVALID: [422, "Isian kunjungan tidak sesuai. Periksa tamu dan acara, lalu coba lagi."],
};
/** A database error as the answer the person reads. */
export function hostingError(error: DbError): never {
  const hit = known[(error.message ?? "").trim()];
  if (hit) throw new ServiceError(hit[0], hit[1]);
  if (missing(error)) throw waitingForMigration();
  databaseError({ message: error.message ?? "", code: error.code });
}
