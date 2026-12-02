import "server-only";
import { ServiceError } from "../../config";

/**
 * A photo's bytes through our own address (`&salin=1` on a file route), for a browser that may not read the storage address directly
 * (its CORS rule): the app builds ZIPs and writes the capture time into the file, so it needs the bytes themselves. The access check
 * already passed in the route; the storage address is short-lived and is fetched here, then streamed on, never kept. Used only as the
 * fallback: the direct address is the normal path and costs the server nothing.
 */
export async function copyThrough(address: string): Promise<Response> {
  const upstream = await fetch(address, { cache: "no-store" });
  if (!upstream.ok || !upstream.body) throw new ServiceError(404, "Foto tidak ditemukan.");
  const headers = new Headers({ "Content-Type": upstream.headers.get("content-type") || "image/jpeg", "Cache-Control": "private, no-store" });
  const length = upstream.headers.get("content-length");
  if (length) headers.set("Content-Length", length);
  return new Response(upstream.body, { status: 200, headers });
}
