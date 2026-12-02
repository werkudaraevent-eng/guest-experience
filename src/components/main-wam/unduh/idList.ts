import { praWamRequest } from "@/components/pra-wam/api";
import { DOWNLOAD_RULES, type DownloadItem } from "@/lib/main-wam/unduh/parts";
import type { IdPage, IdRow } from "@/lib/main-wam/unduh/ids";
import { DownloadFailure } from "@/lib/main-wam/unduh/run";

/*
 * Reads the light id list of a whole tab or album ("Pilih semua", "Unduh semua", keputusan 46): page after page of ids and capture
 * times (500 a page), never the photos' own pages, so hundreds of photos cost a handful of small requests and no memory. The list stops at
 * the download cap (`truncated` then says the rest was left out).
 */

export type IdSource = {
  /** The address of one page of the list (the cursor is the previous page's `next`). */
  page: (cursor?: string) => string;
  /** The address that answers a photo's file (the download route). */
  fileUrl: (id: string) => string;
  /** Which kind of photo, for the size guess when the list gives none. */
  kind: DownloadItem["kind"];
};

const asItem = (source: IdSource, row: IdRow): DownloadItem => ({ id: row.id, takenAt: row.takenAt, url: source.fileUrl(row.id), bytes: row.bytes, kind: source.kind });

/** A request that did not go through, in the words the sheet uses (no connection, signed out, server busy). */
function asFailure(error: unknown): unknown {
  const status = (error as { status?: number } | null)?.status;
  if (error instanceof Error && error.name === "PraWamApiError") {
    if (status === undefined) return new DownloadFailure("offline");
    if (status === 401) return new DownloadFailure("login");
    if (status >= 500 || status === 429) return new DownloadFailure("server");
  }
  return error;
}

export async function loadAllIds(source: IdSource, signal?: AbortSignal, cap: number = DOWNLOAD_RULES.cap): Promise<{ items: DownloadItem[]; truncated: boolean; total: number | null }> {
  const items: DownloadItem[] = [];
  let cursor: string | undefined;
  let total: number | null = null;
  for (let pages = 0; pages < 100; pages++) {
    signal?.throwIfAborted();
    let page: IdPage;
    try { page = (await praWamRequest<IdPage>(source.page(cursor), { signal })).data; } catch (error) { throw asFailure(error); }
    if (total === null) total = page.total;
    for (const row of page.items) items.push(asItem(source, row));
    if (!page.next) return { items, truncated: false, total };
    if (items.length >= cap) return { items: items.slice(0, cap), truncated: true, total };
    cursor = page.next;
  }
  return { items, truncated: true, total };
}
