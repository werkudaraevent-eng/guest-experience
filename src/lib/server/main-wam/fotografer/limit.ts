import "server-only";
import { createHmac } from "node:crypto";
import { rateLimitSecret, ServiceError } from "../../config";
import { databaseError } from "../../http";
import { createPrivilegedClient } from "../../supabase/admin";

/** A counted limit per link (not per network): `scope` and the link's id make the key, only its HMAC is stored. */
export async function linkLimit(scope: string, photographerId: string, limit: number, windowSeconds = 600): Promise<void> {
  const key = createHmac("sha256", rateLimitSecret()).update(`${scope}\0link\0${photographerId}`).digest("hex");
  const { data, error } = await createPrivilegedClient().rpc("consume_rate_limit", { p_key: key, p_limit: limit, p_window_seconds: windowSeconds });
  if (error) databaseError(error);
  if (!data) throw new ServiceError(429, "Terlalu banyak foto dalam waktu singkat. Tunggu sebentar, lalu lanjutkan; foto yang gagal bisa dicoba lagi.");
}
