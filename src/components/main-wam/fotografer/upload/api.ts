import { photographerPortalApi } from "@/lib/routes";
import type { UploadConfirm, UploadStart } from "@/lib/main-wam/fotografer/schema";
import type { Answer, EngineDeps, StartAnswer } from "./engine";

/*
 * The portal's requests: JSON to its own API (the link is in the address), and the PUTs straight to storage with progress
 * (XMLHttpRequest: fetch cannot report how much of a body has gone). Nothing here redirects or signs out: a wrong link is a 404
 * the engine understands.
 */

export async function portalJson<T>(url: string, init: RequestInit & { json?: unknown } = {}): Promise<Answer<T>> {
  const { json, ...rest } = init;
  try {
    const response = await fetch(url, {
      ...rest, credentials: "same-origin", cache: "no-store", referrerPolicy: "no-referrer",
      ...(json !== undefined ? { body: JSON.stringify(json), headers: { "Content-Type": "application/json", ...rest.headers } } : {}),
    });
    const body = await response.json().catch(() => null) as { ok?: boolean; data?: T; message?: string } | null;
    return { status: response.status, data: response.ok && body?.ok ? (body.data ?? null) : null, message: body?.message ?? "" };
  } catch {
    return { status: 0, data: null, message: "" };
  }
}

/** One PUT with progress; resolves with the HTTP status, or 0 when there is no connection. */
export function putWithProgress(url: string, body: Blob, onProgress: (done: number) => void): Promise<number> {
  return new Promise(resolve => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", "image/jpeg");
    request.upload.onprogress = event => { if (event.lengthComputable && event.total > 0) onProgress(Math.min(1, event.loaded / event.total)); };
    request.onload = () => { onProgress(1); resolve(request.status); };
    request.onerror = () => resolve(0);
    request.ontimeout = () => resolve(0);
    request.onabort = () => resolve(0);
    request.timeout = 5 * 60_000;
    request.send(body);
  });
}

type Network = Pick<EngineDeps, "start" | "confirm" | "put">;

/** The engine's network deps for the two addresses of an upload. */
export function uploadNetwork(startUrl: string, confirmUrl: string): Network {
  return {
    start: (input: UploadStart) => portalJson<StartAnswer>(startUrl, { method: "POST", json: input }),
    confirm: (input: UploadConfirm) => portalJson<{ id: string }>(confirmUrl, { method: "POST", json: input }),
    put: putWithProgress,
  };
}

/** The same for one photographer's link. */
export const portalNetwork = (link: string): Network => uploadNetwork(photographerPortalApi.start(link), photographerPortalApi.confirm(link));
