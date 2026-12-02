import { entryTime, photoFileName, zipFileName } from "./names";
import { DOWNLOAD_RULES, planParts, type DownloadItem, type Part, type Plan } from "./parts";
import { stampCaptureTime } from "./stamp";
import { streamZip, zipToBlob, type ZipEntry } from "./zip";

/*
 * The download of many photos as ZIP parts (docs/main-wam/KONTRAK.md, keputusan 46), as a plain state machine the sheet draws:
 * no React and no DOM in here, the browser's pieces (fetch, anchor, share sheet, file picker, wake lock) come in as `deps`, so the
 * tests drive it with fakes. One part at a time; inside a part, three files are fetched at once but handed to the ZIP in order, so
 * memory holds about three photos and the part's output, never the whole download. A part that fails stops the run on that part
 * ("jeda") and `retry()` redoes that part only. `cancel()` aborts every fetch and lets the archive go.
 */

/** auto: each finished part is handed to the browser's download at once. ketuk: iPhone and iPad need a tap per file (the share sheet). pilih: one part streamed into a file the person chose. */
export type SaveMode = "auto" | "ketuk" | "pilih";
export type PartStatus = "menunggu" | "menyiapkan" | "siap" | "tersimpan" | "gagal";
/** Why something failed, in words a person can act on: no connection, signed out, the server is busy, anything else. */
export type FailKind = "offline" | "login" | "server" | "lain";
export type Phase = "rencana" | "jalan" | "jeda" | "selesai" | "batal" | "gagal";

export type PartState = { index: number; photos: number; bytes: number; status: PartStatus; /** Photos handled so far (skipped ones too). */ done: number; skipped: number; fileName: string; error: FailKind | null };
export type RunState = {
  phase: Phase;
  mode: SaveMode;
  label: string;
  photos: number;
  bytes: number;
  parts: PartState[];
  /** The photo list was cut at the cap. */
  truncated: boolean;
  /** Why the run stopped (a part that failed, or the list that could not be read). */
  error: FailKind | null;
  /** What the run waits for from the person (mode ketuk): "simpan" = a finished part waits to be shared; "lanjut" = it was saved, the next part waits for "Lanjut". */
  awaiting: "simpan" | "lanjut" | null;
  /** Photos that were no longer there when their turn came (hidden or deleted meanwhile). */
  skipped: number;
};

/** What a fetch of one photo failed with. "gone" (404, 410) skips that photo; the others stop the part after the tries are used. */
export class DownloadFailure extends Error {
  constructor(readonly kind: FailKind | "gone", message: string = kind) { super(message); this.name = "DownloadFailure"; }
}

export type PickedFile = { write(chunk: Uint8Array): Promise<void>; close(): Promise<void>; abort(): Promise<void> };

export type RunDeps = {
  /** One photo's bytes; throws DownloadFailure (or anything: a TypeError is read as "offline"). */
  fetchBytes: (item: DownloadItem, signal: AbortSignal) => Promise<Uint8Array>;
  /** Hands a finished part to the browser as a download (a link with the download attribute). */
  download: (blob: Blob, fileName: string) => void;
  /** The share sheet with the file; "dibatalkan" when the person closed it; throws when sharing a file is not possible. */
  share?: (file: File) => Promise<"dibagikan" | "dibatalkan">;
  /** Asks the person where to save (must be called in the tap's own turn); null = the person closed the picker; a rejection = no picker here (the plain download is used). */
  pick?: (fileName: string) => Promise<PickedFile | null>;
  /** Keeps the screen awake while it works (best effort). */
  wake?: { acquire(): Promise<void>; release(): void };
  pause?: (ms: number) => Promise<void>;
  /** Writes the capture time into a photo that lacks it (stampCaptureTime). */
  stamp?: (bytes: Uint8Array, takenAt: string) => Uint8Array;
  online?: () => boolean;
  rules?: Partial<Record<keyof typeof DOWNLOAD_RULES, number>>;
};

export type RunInput = {
  /** A name for the ZIP files and the sheet ("Fotoku", "Pemaparan departemen · Rina Lensa"). */
  label: string;
  /** The photos when they are known now; or `load` for a list that still has to be read (select all). */
  items?: readonly DownloadItem[];
  load?: (signal: AbortSignal) => Promise<{ items: DownloadItem[]; truncated?: boolean }>;
  /** Which way parts are saved, given how many there are and whether the tap that started this is still fresh (the list was known then). */
  mode: (parts: number, fresh: boolean) => SaveMode;
};

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

function failKind(error: unknown, online: boolean): FailKind {
  if (error instanceof DownloadFailure && error.kind !== "gone") return error.kind;
  if (!online) return "offline";
  if (error instanceof TypeError) return "offline";
  return "lain";
}

/** Results come out in the order of `items`, at most `concurrency` of them being worked on or waiting at any time. */
async function* inOrder<T, R>(items: readonly T[], work: (item: T, index: number) => Promise<R>, concurrency: number): AsyncGenerator<R> {
  const pending = new Map<number, Promise<R>>();
  let next = 0;
  const fill = () => {
    while (pending.size < concurrency && next < items.length) {
      const index = next++;
      const promise = work(items[index], index);
      promise.catch(() => undefined); // an item that fails while an earlier one is awaited is reported when its turn comes
      pending.set(index, promise);
    }
  };
  fill();
  for (let index = 0; index < items.length; index++) {
    const value = await pending.get(index)!;
    pending.delete(index);
    fill();
    yield value;
  }
}

export class DownloadRun {
  private state: RunState;
  private plan: Plan = { items: [], parts: [], bytes: 0 };
  private listeners = new Set<() => void>();
  private abort = new AbortController();
  private partAbort: AbortController | null = null;
  private cancelled = false;
  private running = false;
  private started = false;
  private fresh = false;
  /** What the picker answered: a file, null (the person closed it) or undefined (it could not open: save the plain way). */
  private picking: Promise<PickedFile | null | undefined> | null = null;
  private held: { index: number; blob: Blob; name: string } | null = null;
  private tap: ((saved: boolean) => void) | null = null;
  private next: ((go: boolean) => void) | null = null;
  private readonly rules: Record<keyof typeof DOWNLOAD_RULES, number>;
  private readonly deps: RunDeps & Required<Pick<RunDeps, "pause" | "stamp" | "online">>;

  constructor(private readonly input: RunInput, deps: RunDeps) {
    this.rules = { ...DOWNLOAD_RULES, ...deps.rules };
    this.deps = { ...deps, pause: deps.pause ?? sleep, stamp: deps.stamp ?? ((bytes, takenAt) => stampCaptureTime(bytes, takenAt)), online: deps.online ?? (() => (typeof navigator === "undefined" ? true : navigator.onLine !== false)) };
    this.state = { phase: "rencana", mode: "auto", label: input.label, photos: 0, bytes: 0, parts: [], truncated: false, error: null, awaiting: null, skipped: 0 };
    if (input.items) this.setPlan(input.items, false);
  }

  /* ── State, as the sheet reads it ─────────────────────────────────────────────────────────── */

  getState = (): RunState => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private set(patch: Partial<RunState>) { this.state = { ...this.state, ...patch }; this.listeners.forEach(listener => listener()); }
  private setPart(index: number, patch: Partial<PartState>) {
    this.set({ parts: this.state.parts.map(part => (part.index === index ? { ...part, ...patch } : part)) });
  }

  private setPlan(items: readonly DownloadItem[], truncated: boolean) {
    this.plan = planParts(items, this.rules);
    const parts = this.plan.parts;
    this.fresh = !this.started;
    const mode = this.input.mode(parts.length, this.fresh);
    this.state = {
      ...this.state, mode, photos: this.plan.items.length, bytes: this.plan.bytes, truncated,
      parts: parts.map(part => ({ index: part.index, photos: part.items.length, bytes: part.bytes, status: "menunggu", done: 0, skipped: 0, fileName: zipFileName(this.input.label, part.index, parts.length), error: null })),
    };
  }

  /** The ZIP's own name for a part. */
  fileNameOf = (index: number) => this.state.parts.find(part => part.index === index)?.fileName ?? zipFileName(this.input.label, index, this.state.parts.length);

  /* ── Running ──────────────────────────────────────────────────────────────────────────────── */

  /**
   * Starts the download. Call it straight from the tap: when the photos are known and the mode is "pilih", the file picker is asked
   * for before anything else is awaited (a browser only opens it for a fresh tap).
   */
  start(): Promise<void> {
    if (this.started) return Promise.resolve();
    this.started = true;
    this.set({ phase: this.input.items ? "jalan" : "rencana" });
    if (this.input.items && this.state.mode === "pilih" && this.deps.pick && this.state.parts.length === 1) {
      this.picking = this.deps.pick(this.state.parts[0].fileName).catch(() => undefined);
    }
    void this.deps.wake?.acquire().catch(() => undefined);
    return this.begin();
  }

  private async begin(): Promise<void> {
    if (!this.input.items) {
      try {
        const loaded = await this.input.load!(this.abort.signal);
        if (this.cancelled) return;
        if (!loaded.items.length) { this.set({ phase: "gagal", error: null, photos: 0 }); this.deps.wake?.release(); return; }
        this.setPlan(loaded.items, !!loaded.truncated);
        // The tap is long gone: a picker cannot open now, so a one-part download is saved the plain way.
        if (this.state.mode === "pilih") this.set({ mode: "auto" });
        this.set({ phase: "jalan" });
      } catch (error) {
        if (this.cancelled) return;
        this.set({ phase: "gagal", error: failKind(error, this.deps.online()) });
        this.deps.wake?.release();
        return;
      }
    }
    await this.loop();
  }

  private async loop(): Promise<void> {
    if (this.running || this.cancelled) return;
    this.running = true;
    try {
      for (const part of this.plan.parts) {
        const current = this.state.parts.find(item => item.index === part.index)!;
        if (current.status === "tersimpan") continue;
        const ok = await this.doPart(part);
        if (this.cancelled) return;
        if (!ok) { this.set({ phase: "jeda" }); return; }
        const more = this.state.parts.some(item => item.status !== "tersimpan");
        if (more && this.state.mode === "auto") await this.deps.pause(800);
        if (more && this.state.mode === "ketuk" && !(await this.waitForContinue())) return;
        if (this.cancelled) return;
      }
      this.set({ phase: "selesai", awaiting: null });
    } finally {
      this.running = false;
      if (this.state.phase !== "jalan") this.deps.wake?.release();
    }
  }

  private async doPart(part: Part): Promise<boolean> {
    this.setPart(part.index, { status: "menyiapkan", done: 0, skipped: 0, error: null });
    const name = this.fileNameOf(part.index);
    try {
      if (this.state.mode === "pilih" && this.picking) {
        const handle = await this.picking;
        this.picking = null;
        if (handle === null) { this.cancel(); return false; } // the person closed the picker: nothing is saved, nothing failed
        if (handle) return await this.streamPart(part, handle);
      }
      const { blob, files } = await this.build(part);
      if (this.cancelled) return false;
      if (!files) { this.setPart(part.index, { status: "tersimpan" }); return true; } // every photo of it was gone: nothing to save
      if (this.state.mode === "ketuk") return await this.waitForTap(part.index, blob, name);
      this.deps.download(blob, name);
      this.setPart(part.index, { status: "tersimpan" });
      return true;
    } catch (error) {
      if (this.cancelled) return false;
      const kind = failKind(error, this.deps.online());
      this.setPart(part.index, { status: "gagal", error: kind });
      this.set({ error: kind });
      return false;
    }
  }

  /** The photos of one part as ZIP entries, in order, fetched three at a time. */
  private async *entries(part: Part, signal: AbortSignal, count: { files: number }): AsyncGenerator<ZipEntry> {
    const total = this.plan.items.length;
    const fetchOne = async (item: DownloadItem): Promise<Uint8Array | null> => {
      for (let attempt = 1; ; attempt++) {
        signal.throwIfAborted();
        try {
          const bytes = await this.deps.fetchBytes(item, signal);
          if (!bytes.length) throw new DownloadFailure("lain", "empty");
          return this.deps.stamp(bytes, item.takenAt);
        } catch (error) {
          if (signal.aborted) throw error;
          if (error instanceof DownloadFailure && error.kind === "gone") return null;
          const kind = failKind(error, this.deps.online());
          // Signed out cannot be fixed by trying again; with no connection a try is cheap but a wait is not worth it for long.
          if (kind === "login" || attempt >= this.rules.attempts) throw error;
          await this.deps.pause(400 * 2 ** (attempt - 1));
        }
      }
    };
    let skipped = 0, done = 0;
    let index = 0;
    for await (const data of inOrder(part.items, item => fetchOne(item), this.rules.concurrency)) {
      const item = part.items[index];
      const seq = part.firstSeq + index;
      index += 1; done += 1;
      if (!data) { skipped += 1; this.setPart(part.index, { done, skipped }); continue; }
      count.files += 1;
      this.setPart(part.index, { done, skipped });
      yield { name: photoFileName(item.takenAt, { seq, total, fallback: item.id }), data, mtime: entryTime(item.takenAt) };
    }
    if (skipped) this.set({ skipped: this.state.skipped + skipped });
  }

  private linked(): AbortController {
    const controller = new AbortController();
    const stop = () => controller.abort();
    if (this.abort.signal.aborted) controller.abort(); else this.abort.signal.addEventListener("abort", stop, { once: true });
    this.partAbort = controller;
    return controller;
  }

  private async build(part: Part): Promise<{ blob: Blob; files: number }> {
    const controller = this.linked();
    const count = { files: 0 };
    try {
      const blob = await zipToBlob(this.entries(part, controller.signal, count), controller.signal);
      return { blob, files: count.files };
    } catch (error) {
      controller.abort(); // the fetches still running stop with the part
      throw error;
    }
  }

  private async streamPart(part: Part, handle: PickedFile): Promise<boolean> {
    const controller = this.linked();
    const count = { files: 0 };
    try {
      await streamZip(this.entries(part, controller.signal, count), chunk => handle.write(chunk), controller.signal);
      await handle.close();
      this.setPart(part.index, { status: "tersimpan" });
      return true;
    } catch (error) {
      controller.abort();
      await handle.abort().catch(() => undefined);
      throw error;
    }
  }

  /** A finished part waits for the tap that shares it; resolves when it is saved, or the run is cancelled. */
  private waitForTap(index: number, blob: Blob, name: string): Promise<boolean> {
    this.held = { index, blob, name };
    this.setPart(index, { status: "siap" });
    this.set({ awaiting: "simpan" });
    return new Promise<boolean>(resolve => {
      this.tap = saved => {
        this.tap = null; this.held = null;
        this.set({ awaiting: null });
        if (saved) this.setPart(index, { status: "tersimpan" });
        resolve(saved);
      };
    });
  }

  /** A part was saved and more are left: wait for "Lanjut" (the person may be in another app, moving the file; nothing is fetched meanwhile). */
  private waitForContinue(): Promise<boolean> {
    this.set({ awaiting: "lanjut" });
    return new Promise<boolean>(resolve => {
      this.next = go => { this.next = null; this.set({ awaiting: null }); resolve(go); };
    });
  }

  /** The tap on "Lanjut ke bagian berikutnya" (mode ketuk). */
  continueNext(): void { this.next?.(true); }

  /**
   * The tap on "Simpan bagian N" (mode ketuk). Share and download calls happen in this very turn: nothing is awaited before them.
   * The share sheet closed without saving leaves the part waiting; a browser that cannot share the file gets the plain download.
   */
  saveHeld(): Promise<void> {
    const held = this.held;
    if (!held || !this.tap) return Promise.resolve();
    const file = new File([held.blob], held.name, { type: "application/zip" });
    const done = this.tap;
    const fallback = () => { this.deps.download(held.blob, held.name); done(true); };
    if (!this.deps.share) { fallback(); return Promise.resolve(); }
    let sharing: Promise<"dibagikan" | "dibatalkan">;
    try { sharing = this.deps.share(file); } catch { fallback(); return Promise.resolve(); }
    return sharing.then(result => { if (result === "dibagikan") done(true); }, fallback);
  }

  /** Redoes the part that failed (only that one) and goes on with the rest. */
  retry(): Promise<void> {
    if (this.state.phase !== "jeda" || this.running) return Promise.resolve();
    this.set({ phase: "jalan", error: null });
    void this.deps.wake?.acquire().catch(() => undefined);
    return this.loop();
  }

  /** Stops everything: fetches are aborted, a held part and a half-written file are let go. */
  cancel(): void {
    if (this.cancelled) return;
    this.cancelled = true;
    this.abort.abort();
    this.partAbort?.abort();
    this.held = null;
    const tap = this.tap; this.tap = null;
    const next = this.next; this.next = null;
    if (this.picking) void this.picking.then(handle => handle?.abort()).catch(() => undefined);
    this.picking = null;
    this.set({ phase: "batal", awaiting: null });
    tap?.(false);
    next?.(false);
    this.deps.wake?.release();
  }
}
