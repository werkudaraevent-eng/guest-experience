/*
 * A ZIP written as it goes (docs/main-wam/KONTRAK.md, keputusan 46). fflate is loaded when the first ZIP is made (not before: most visits
 * never download). Photos are JPEG, already compressed, so entries are stored, not deflated: nothing is spent on CPU, and the archive is
 * the photos' size plus a small header each. Entries are pushed one by one and each one's chunks go to `write` before the next photo is
 * touched, so memory holds one part's output at most (the Blob of a part, or nothing at all when `write` is a file stream).
 */

export type ZipEntry = { name: string; data: Uint8Array; /** The entry's modification time (the photo's capture time). */ mtime?: Date };
export type ZipWrite = (chunk: Uint8Array) => void | Promise<void>;

const DOS_FIRST = Date.UTC(1980, 0, 2);
const DOS_LAST = Date.UTC(2099, 11, 30);

/** A time the ZIP's date field can hold (1980–2099); anything else becomes "now". */
const holdable = (date: Date | undefined): Date => (date && date.getTime() >= DOS_FIRST && date.getTime() <= DOS_LAST ? date : new Date());

/** Writes the entries as a ZIP into `write`, in order; resolves with what was written. Stops (rejects) at an abort. */
export async function streamZip(entries: AsyncIterable<ZipEntry> | Iterable<ZipEntry>, write: ZipWrite, signal?: AbortSignal): Promise<{ files: number; bytes: number }> {
  const { Zip, ZipPassThrough } = await import("fflate");
  const queue: Uint8Array[] = [];
  let failure: Error | null = null;
  let bytes = 0;
  const zip = new Zip((error, chunk) => { if (error) failure = error; else queue.push(chunk); });
  const flush = async () => {
    while (queue.length) { const chunk = queue.shift()!; bytes += chunk.length; await write(chunk); }
    if (failure) throw failure;
  };
  let files = 0;
  try {
    for await (const entry of entries) {
      signal?.throwIfAborted();
      const file = new ZipPassThrough(entry.name);
      file.mtime = holdable(entry.mtime);
      zip.add(file);
      file.push(entry.data, true);
      files += 1;
      await flush();
    }
    signal?.throwIfAborted();
    zip.end();
    await flush();
  } catch (error) {
    // A cut-off archive is never handed on: stop the writer's machinery and let the caller see why.
    try { zip.terminate(); } catch { /* already finished */ }
    throw error;
  }
  return { files, bytes };
}

/** A batch of chunks becomes a Blob of its own once it reaches this size: the browser keeps Blobs outside the page's memory (on disk when big). */
const BATCH_BYTES = 8 * 1024 * 1024;

/**
 * The ZIP of a part as one Blob (what a download link or a share sheet takes). The output is gathered in small Blobs as it comes, and
 * the final Blob only points at them, so the page holds a few photos, not the part twice.
 */
export async function zipToBlob(entries: AsyncIterable<ZipEntry> | Iterable<ZipEntry>, signal?: AbortSignal): Promise<Blob> {
  const blobs: Blob[] = [];
  let pending: BlobPart[] = [];
  let size = 0;
  await streamZip(entries, chunk => {
    pending.push(chunk as Uint8Array<ArrayBuffer>);
    size += chunk.length;
    if (size >= BATCH_BYTES) { blobs.push(new Blob(pending)); pending = []; size = 0; }
  }, signal);
  if (pending.length) blobs.push(new Blob(pending));
  return new Blob(blobs, { type: "application/zip" });
}
